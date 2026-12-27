import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  KeyRound,
  Briefcase,
  Crown,
  Users,
  ArrowRightCircle,
  Mail,
  Hash,
  Globe,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Send,
  X,
  Info,
  Fingerprint,
  Code2,
  Sun,
  Moon
} from 'lucide-react';
import { playChime, playSuccess, playKamuiWarp } from '../utils/audio';
import {
  verifyPassword,
  hashPassword,
  checkLoginRateLimit,
  recordFailedLogin,
  recordSuccessfulLogin
} from '../utils/security';
import { supabase, isSupabaseConfigured } from '../utils/supabaseClient';
import {
  getDeviceThemePreference,
  saveDeviceThemePreference,
  resolveEffectiveTheme,
  isDarkThemeName,
  applyThemeToDocument,
  subscribeSystemThemeChange
} from '../utils/theme';

const DEFAULT_ADMIN_HASH = 'c0d34a58fb5b7be233b1ca92ff13f689bf33ffbf211ef4dbb1a5b7217030239e'; // SDM@Admin2026
const DEFAULT_PIN_HASH = '157d559add00f29857410b76c5afd79a183575199db7d8104f3227d6c717930b'; // 202601

export default function LoginPage({
  onLoginSuccess,
  onReplayLoading,
  companyConfig = {},
  staffAccounts = [],
  onRequestAccess = () => { }
}) {
  const [loginMode, setLoginMode] = useState('admin'); // 'admin' | 'staff'
  const [authMethod, setAuthMethod] = useState('password'); // 'password' | 'otp' | 'pin' | 'sso'

  // Password login state
  const [adminUsername, setAdminUsername] = useState(companyConfig.adminUsername || 'admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // OTP login state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpResendTimer, setOtpResendTimer] = useState(0);
  const [otpTargetAccount, setOtpTargetAccount] = useState(null);
  const otpInputRefs = useRef([]);

  // Quick PIN state
  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', '']);
  const pinInputRefs = useRef([]);

  // SSO & Reset / Request Access states
  const [ssoLoadingProvider, setSsoLoadingProvider] = useState(null);
  const [showDemoCreds, setShowDemoCreds] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestForm, setRequestForm] = useState({ name: '', email: '', department: 'Software Engineering', role: 'Software Engineer', reason: '' });
  const [requestSubmitted, setRequestSubmitted] = useState(false);

  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const adminEmail = (companyConfig.adminEmail || 'admin@sdmsoftware.com').toLowerCase();
  const adminRoleName = companyConfig.currentRole || 'SDM Admin (Managing Director & CTO)';

  useEffect(() => {
    if (otpResendTimer <= 0) return;
    const t = setInterval(() => {
      setOtpResendTimer(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [otpResendTimer]);

  const clearFeedback = () => {
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleModeSwitch = (mode) => {
    playChime();
    setLoginMode(mode);
    setOtpSent(false);
    setGeneratedOtp('');
    setOtpDigits(['', '', '', '', '', '']);
    setPinDigits(['', '', '', '', '', '']);
    clearFeedback();
  };

  const handleMethodSwitch = (method) => {
    playChime();
    setAuthMethod(method);
    setOtpSent(false);
    setGeneratedOtp('');
    setOtpDigits(['', '', '', '', '', '']);
    setPinDigits(['', '', '', '', '', '']);
    clearFeedback();
  };

  const completeLogin = (payload) => {
    setIsAuthenticating(true);
    playSuccess();
    setTimeout(() => {
      playKamuiWarp();
      onLoginSuccess({ ...payload, rememberMe });
    }, 400);
  };

  // =========================================================================
  // METHOD 1: USERNAME / EMAIL + PASSWORD
  // =========================================================================
  const handleAdminPasswordLogin = async (e) => {
    if (e) e.preventDefault();
    clearFeedback();

    const rateCheck = checkLoginRateLimit('admin');
    if (!rateCheck.allowed) {
      setErrorMsg(rateCheck.message);
      return;
    }

    const userInput = adminUsername.trim().toLowerCase();
    if (!userInput || !adminPassword.trim()) {
      setErrorMsg('Please enter both your administrator username/email and password.');
      return;
    }

    const allowedAdminIds = [
      (companyConfig.adminUsername || 'admin').toLowerCase(),
      (companyConfig.leader || 'sdm admin').toLowerCase(),
      adminEmail,
      'admin',
      'sdm admin'
    ];
    const isValidUser = allowedAdminIds.includes(userInput);

    const targetHash = companyConfig.adminPasswordHash || DEFAULT_ADMIN_HASH;
    let isPasswordCorrect = false;
    if (companyConfig.adminPassword) {
      isPasswordCorrect = adminPassword === companyConfig.adminPassword;
    } else {
      isPasswordCorrect = await verifyPassword(adminPassword, targetHash);
    }

    if (!isValidUser || !isPasswordCorrect) {
      const failResult = recordFailedLogin('admin');
      setErrorMsg(
        failResult.locked
          ? `Too many failed attempts. Super Admin portal locked for ${failResult.remainingSeconds}s.`
          : `Invalid administrator credentials. ${failResult.remainingAttempts} attempt(s) remaining.`
      );
      return;
    }

    recordSuccessfulLogin('admin');
    completeLogin({
      username: companyConfig.leader || 'SDM Admin',
      role: adminRoleName,
      isStaff: false,
      account: null,
      authMethod: 'Password (SHA-256)'
    });
  };

  const handleStaffPasswordLogin = async (e) => {
    if (e) e.preventDefault();
    clearFeedback();

    const rateCheck = checkLoginRateLimit('staff');
    if (!rateCheck.allowed) {
      setErrorMsg(rateCheck.message);
      return;
    }

    if (!staffUsername.trim() || !staffPassword.trim()) {
      setErrorMsg('Please enter your work username/email and assigned password.');
      return;
    }

    const userQuery = staffUsername.trim().toLowerCase();
    const matchedStaff = staffAccounts.find(
      s => s.username.toLowerCase() === userQuery || s.email.toLowerCase() === userQuery
    );

    let isStaffValid = false;
    if (matchedStaff && matchedStaff.status === 'Active') {
      if (matchedStaff.passwordHash) {
        isStaffValid = await verifyPassword(staffPassword, matchedStaff.passwordHash);
      } else if (matchedStaff.password) {
        isStaffValid = staffPassword === matchedStaff.password;
      }
    }

    if (!isStaffValid) {
      const failResult = recordFailedLogin('staff');
      setErrorMsg(
        failResult.locked
          ? `Too many failed attempts. Team login locked for ${failResult.remainingSeconds}s.`
          : `Invalid team member credentials. ${failResult.remainingAttempts} attempt(s) remaining.`
      );
      return;
    }

    recordSuccessfulLogin('staff');
    completeLogin({
      username: matchedStaff.name,
      role: matchedStaff.role,
      isStaff: true,
      account: matchedStaff,
      authMethod: 'Password (SHA-256)'
    });
  };

  // =========================================================================
  // METHOD 2: EMAIL ONE-TIME PASSCODE (OTP / MAGIC CODE)
  // =========================================================================
  const resolveAccountByEmail = (email) => {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;

    if (loginMode === 'admin') {
      if (clean === adminEmail || clean === (companyConfig.adminUsername || 'admin').toLowerCase()) {
        return {
          username: companyConfig.leader || 'SDM Admin',
          role: adminRoleName,
          email: adminEmail,
          isStaff: false,
          account: null
        };
      }
      return null;
    }

    const staff = staffAccounts.find(
      s => s.status === 'Active' && (s.email.toLowerCase() === clean || s.username.toLowerCase() === clean)
    );
    if (!staff) return null;
    return {
      username: staff.name,
      role: staff.role,
      email: staff.email,
      isStaff: true,
      account: staff
    };
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    clearFeedback();

    const target = resolveAccountByEmail(otpEmail);
    if (!target) {
      setErrorMsg(
        loginMode === 'admin'
          ? `Enter a registered Super Admin email (e.g., ${adminEmail}).`
          : 'No active SDM team account matched that work email or username.'
      );
      return;
    }

    // Attempt Supabase Magic Link / OTP if enabled, while also supplying local 6-digit verification code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setOtpTargetAccount(target);
    setOtpSent(true);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpResendTimer(45);
    playSuccess();

    if (isSupabaseConfigured && supabase && target.email.includes('@')) {
      try {
        await supabase.auth.signInWithOtp({
          email: target.email,
          options: { shouldCreateUser: false }
        });
      } catch {
        // Silently continue with workspace verification code
      }
    }

    setStatusMsg(`Verification code dispatched to ${target.email}. (Demo OTP: ${code})`);
    setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
  };

  const handleOtpDigitChange = (idx, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    if (digit && idx < 5) {
      otpInputRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtpDigits(next);
    otpInputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleVerifyOtp = (e) => {
    if (e) e.preventDefault();
    clearFeedback();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setErrorMsg('Please enter all 6 digits of your verification code.');
      return;
    }
    if (entered !== generatedOtp) {
      const failResult = recordFailedLogin(loginMode);
      setErrorMsg(
        failResult.locked
          ? `Too many invalid codes. Locked for ${failResult.remainingSeconds}s.`
          : `Incorrect verification code. ${failResult.remainingAttempts} attempt(s) remaining.`
      );
      return;
    }
    recordSuccessfulLogin(loginMode);
    completeLogin({
      username: otpTargetAccount.username,
      role: otpTargetAccount.role,
      isStaff: otpTargetAccount.isStaff,
      account: otpTargetAccount.account,
      authMethod: 'Email OTP (6-Digit)'
    });
  };

  // =========================================================================
  // METHOD 3: EXECUTIVE SECURITY PIN
  // =========================================================================
  const handlePinDigitChange = (idx, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...pinDigits];
    next[idx] = digit;
    setPinDigits(next);
    if (digit && idx < 5) {
      pinInputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePinKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !pinDigits[idx] && idx > 0) {
      pinInputRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyPin = async (e) => {
    if (e) e.preventDefault();
    clearFeedback();

    const rateCheck = checkLoginRateLimit(loginMode);
    if (!rateCheck.allowed) {
      setErrorMsg(rateCheck.message);
      return;
    }

    const pin = pinDigits.join('');
    if (pin.length < 6) {
      setErrorMsg('Enter your full 6-digit SDM security PIN.');
      return;
    }

    const targetHash = companyConfig.adminPinHash || DEFAULT_PIN_HASH;
    const isValid = await verifyPassword(pin, targetHash);

    if (!isValid) {
      const failResult = recordFailedLogin(loginMode);
      setPinDigits(['', '', '', '', '', '']);
      pinInputRefs.current[0]?.focus();
      setErrorMsg(
        failResult.locked
          ? `Security PIN locked for ${failResult.remainingSeconds}s due to repeated failures.`
          : `Invalid security PIN. ${failResult.remainingAttempts} attempt(s) remaining.`
      );
      return;
    }

    recordSuccessfulLogin(loginMode);
    if (loginMode === 'staff' && staffAccounts.length > 0) {
      const activeStaff = staffAccounts.find(s => s.status === 'Active') || staffAccounts[0];
      completeLogin({
        username: activeStaff.name,
        role: activeStaff.role,
        isStaff: true,
        account: activeStaff,
        authMethod: 'Security PIN'
      });
    } else {
      completeLogin({
        username: companyConfig.leader || 'SDM Admin',
        role: adminRoleName,
        isStaff: false,
        account: null,
        authMethod: 'Security PIN'
      });
    }
  };

  // =========================================================================
  // METHOD 4: CORPORATE SSO (Google / Microsoft / GitHub via Supabase OAuth)
  // =========================================================================
  const handleSsoLogin = async (provider, label) => {
    clearFeedback();
    playChime();
    setSsoLoadingProvider(provider);

    if (!isSupabaseConfigured || !supabase) {
      setSsoLoadingProvider(null);
      setErrorMsg(`${label} SSO requires Supabase OAuth configuration. Use Password, OTP, or Security PIN for now.`);
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin }
      });
      if (error) {
        setErrorMsg(`${label} SSO is not enabled yet in your Supabase project (${error.message}). Enable it under Supabase → Authentication → Providers.`);
      } else {
        setStatusMsg(`Redirecting securely to ${label}...`);
      }
    } catch (err) {
      setErrorMsg(`Unable to initiate ${label} SSO: ${err.message}`);
    } finally {
      setSsoLoadingProvider(null);
    }
  };

  const handleSelectStaffAccount = (staff) => {
    playChime();
    if (authMethod === 'otp') {
      setOtpEmail(staff.email);
      setOtpSent(false);
    } else {
      setAuthMethod('password');
      setStaffUsername(staff.username);
      setStaffPassword('');
      setTimeout(() => document.getElementById('staff-password-input')?.focus(), 60);
    }
    clearFeedback();
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    playSuccess();
    setForgotSubmitted(true);
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.resetPasswordForEmail(forgotEmail.trim());
      } catch {
        // non-blocking
      }
    }
  };

  const handleAccessRequestSubmit = async (e) => {
    e.preventDefault();
    if (!requestForm.name.trim() || !requestForm.email.trim()) return;
    playSuccess();
    const requestHash = await hashPassword('SDM@Team2026');
    onRequestAccess({
      ...requestForm,
      requestedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      tempHash: requestHash
    });
    setRequestSubmitted(true);
  };

  const [isDarkLogin, setIsDarkLogin] = useState(() =>
    isDarkThemeName(resolveEffectiveTheme(getDeviceThemePreference()))
  );

  useEffect(() => {
    applyThemeToDocument(isDarkLogin ? 'macos-dark' : 'macos-light');
  }, [isDarkLogin]);

  // Adapt Login screen automatically when user toggles phone/OS Dark Mode
  useEffect(() => {
    return subscribeSystemThemeChange((sysTheme) => {
      if (getDeviceThemePreference() === 'system') {
        setIsDarkLogin(isDarkThemeName(sysTheme));
      }
    });
  }, []);

  return (
    <div className="login-page-container macos-login-canvas" id="sdm-login-page">
      {/* Subtle Apple-style neutral canvas (no loud image clutter) */}
      <div className="login-bg-media macos-login-bg"></div>

      {/* Top Navigation Bar */}
      <div className="login-top-bar macos-login-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src={companyConfig.logoUrl || '/sdm_logo.svg'}
            alt="Software Developer Machine"
            style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'contain', flexShrink: 0 }}
          />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)', letterSpacing: '-0.015em' }}>
              {companyConfig.name || 'Software Developer Machine'}
            </span>
            <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              SDM Identity Portal
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="action-icon-btn"
            onClick={() => {
              setIsDarkLogin(prev => {
                const next = !prev;
                saveDeviceThemePreference(next ? 'macos-dark' : 'macos-light');
                return next;
              });
            }}
            title={isDarkLogin ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle appearance"
          >
            {isDarkLogin ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              playChime();
              setRequestSubmitted(false);
              setShowRequestModal(true);
            }}
            style={{ fontSize: '12.5px', padding: '0 12px', height: 32 }}
          >
            <UserPlus size={14} strokeWidth={1.5} />
            <span className="header-hide-mobile">Request Access</span>
          </button>

          <button
            id="replay-loading-screen-btn"
            className="btn-secondary"
            onClick={() => { playChime(); onReplayLoading(); }}
            style={{ fontSize: '12.5px', padding: '0 12px', height: 32 }}
            title="Replay Loading Screen"
          >
            <RotateCcw size={14} strokeWidth={1.5} />
            <span className="header-hide-mobile">Intro</span>
          </button>
        </div>
      </div>

      {/* Center Authentication Card */}
      <div className="login-card-wrapper">
        <div className="login-glass-card">
          {/* Brand Header */}
          <div className="login-card-header">
            <div className="login-avatar-seal-box">
              <img
                src={companyConfig.loginAvatarUrl || companyConfig.logoUrl || '/sdm_logo.svg'}
                alt="SDM Brand Emblem"
                className="login-avatar-seal"
                style={{ objectFit: 'contain' }}
              />
              <div
                className="login-onepiece-badge"
                style={{ background: loginMode === 'admin' ? 'var(--accent-crimson)' : 'var(--accent-purple)' }}
              >
                {loginMode === 'admin' ? <Crown size={18} color="#ffffff" /> : <Users size={18} color="#ffffff" />}
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <span
                className={`status-badge ${loginMode === 'admin' ? 's_rank' : 'a_rank'}`}
                style={{ fontSize: '10.5px', padding: '3px 10px', marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                {loginMode === 'admin' ? (
                  <>
                    <ShieldCheck size={12} /> SUPER ADMIN // FULL CONTROL
                  </>
                ) : (
                  <>
                    <Code2 size={12} /> TEAM MEMBER // WORKSPACE ACCESS
                  </>
                )}
              </span>
              <h2 className="login-title" style={{ fontSize: '22px', fontWeight: 800 }}>
                {companyConfig.loginTitle || (loginMode === 'admin' ? 'SDM Administrator Sign In' : 'SDM Team Sign In')}
              </h2>
              <p className="login-desc" style={{ fontSize: '12.5px', maxWidth: 440, margin: '4px auto 0 auto', color: 'var(--text-secondary)' }}>
                {loginMode === 'admin'
                  ? 'Manage software projects, client needs, team access permissions, cloud billing, and company settings.'
                  : 'Sign in to track sprints, client feature requests, bugs, documentation, and deliverables.'}
              </p>
            </div>
          </div>

          {/* ROLE SELECTOR */}
          <div className="login-role-switch-grid">
            <button
              id="admin-login-tab-btn"
              type="button"
              className={`login-role-btn ${loginMode === 'admin' ? 'active' : ''}`}
              style={{
                background: loginMode === 'admin' ? 'rgba(37, 99, 235, 0.2)' : 'transparent',
                borderColor: loginMode === 'admin' ? 'var(--accent-crimson)' : 'transparent'
              }}
              onClick={() => handleModeSwitch('admin')}
            >
              <Crown size={15} color={loginMode === 'admin' ? '#60a5fa' : 'var(--text-muted)'} />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 800, fontSize: '12.5px', color: loginMode === 'admin' ? '#ffffff' : 'var(--text-secondary)' }}>Super Admin</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Director / CTO Access</div>
              </div>
            </button>

            <button
              id="staff-login-tab-btn"
              type="button"
              className={`login-role-btn ${loginMode === 'staff' ? 'active' : ''}`}
              style={{
                background: loginMode === 'staff' ? 'rgba(99, 102, 241, 0.22)' : 'transparent',
                borderColor: loginMode === 'staff' ? 'var(--accent-purple)' : 'transparent'
              }}
              onClick={() => handleModeSwitch('staff')}
            >
              <Users size={15} color={loginMode === 'staff' ? '#a5b4fc' : 'var(--text-muted)'} />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 800, fontSize: '12.5px', color: loginMode === 'staff' ? '#ffffff' : 'var(--text-secondary)' }}>Team Login</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Engineer / Staff Role</div>
              </div>
            </button>
          </div>

          {/* AUTH METHOD SELECTOR (4 PROFESSIONAL SIGN-IN METHODS) */}
          <div className="login-method-tabs" role="tablist" aria-label="Authentication methods">
            {[
              { id: 'password', label: 'Password', icon: KeyRound },
              { id: 'otp', label: 'Email OTP', icon: Mail },
              { id: 'pin', label: 'Quick PIN', icon: Hash },
              { id: 'sso', label: 'SSO', icon: Globe }
            ].map(m => {
              const Icon = m.icon;
              const isActive = authMethod === m.id;
              return (
                <button
                  key={m.id}
                  id={`auth-method-${m.id}-btn`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`login-method-tab ${isActive ? 'active' : ''}`}
                  onClick={() => handleMethodSwitch(m.id)}
                >
                  <Icon size={13} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Feedback Banners */}
          {errorMsg && (
            <div className="login-error-banner" id="login-error-message" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div
              id="login-status-message"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#6ee7b7',
                fontSize: '12px'
              }}
            >
              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* =================================================================
              METHOD 1: PASSWORD LOGIN
              ================================================================= */}
          {authMethod === 'password' && (
            loginMode === 'admin' ? (
              <form onSubmit={handleAdminPasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>Admin Username or Work Email</label>
                  <div className="input-with-icon">
                    <User size={16} className="input-icon" />
                    <input
                      id="admin-username-input"
                      type="text"
                      required
                      className="form-control"
                      style={{ paddingLeft: '38px' }}
                      placeholder="admin or admin@sdmsoftware.com"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>Administrator Password</label>
                    <button
                      type="button"
                      onClick={() => { setForgotSubmitted(false); setForgotEmail(adminEmail); setShowForgotModal(true); }}
                      style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '11px', cursor: 'pointer', padding: 0 }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="input-with-icon">
                    <KeyRound size={16} className="input-icon" />
                    <input
                      id="admin-password-input"
                      type={showAdminPassword ? 'text' : 'password'}
                      required
                      className="form-control"
                      style={{ paddingLeft: '38px', paddingRight: '38px' }}
                      placeholder="Enter administrator password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                    >
                      {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', flexWrap: 'wrap', gap: 6 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                    Keep me signed in
                  </label>
                  <span style={{ color: '#60a5fa', fontSize: '10.5px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    SHA-256 Protected
                  </span>
                </div>

                <button
                  id="admin-login-submit-btn"
                  type="submit"
                  className="btn-primary"
                  disabled={isAuthenticating}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px', fontSize: '14px' }}
                >
                  {isAuthenticating ? (
                    <>
                      <span className="brand-pulse-dot"></span>
                      <span>Signing in to SDM ERP...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={16} />
                      <span>Sign In as Super Admin</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <form onSubmit={handleStaffPasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>Work Email or Username</label>
                    <div className="input-with-icon">
                      <Briefcase size={16} className="input-icon" />
                      <input
                        id="staff-username-input"
                        type="text"
                        required
                        className="form-control"
                        style={{ paddingLeft: '38px' }}
                        placeholder="e.g. david.miller or sarah.chen@sdmsoftware.com"
                        value={staffUsername}
                        onChange={(e) => setStaffUsername(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>Team Member Password</label>
                      <button
                        type="button"
                        onClick={() => { setForgotSubmitted(false); setForgotEmail(''); setShowForgotModal(true); }}
                        style={{ background: 'none', border: 'none', color: '#a5b4fc', fontSize: '11px', cursor: 'pointer', padding: 0 }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="input-with-icon">
                      <KeyRound size={16} className="input-icon" />
                      <input
                        id="staff-password-input"
                        type={showStaffPassword ? 'text' : 'password'}
                        required
                        className="form-control"
                        style={{ paddingLeft: '38px', paddingRight: '38px' }}
                        placeholder="Enter team password"
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowStaffPassword(!showStaffPassword)}
                        aria-label={showStaffPassword ? 'Hide password' : 'Show password'}
                      >
                        {showStaffPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button
                    id="staff-login-submit-btn"
                    type="submit"
                    className="btn-primary"
                    disabled={isAuthenticating}
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      padding: '12px',
                      fontSize: '14px',
                      background: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
                      boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)'
                    }}
                  >
                    {isAuthenticating ? (
                      <>
                        <span className="brand-pulse-dot" style={{ background: '#a5b4fc' }}></span>
                        <span>Verifying Role Permissions...</span>
                      </>
                    ) : (
                      <>
                        <Users size={16} />
                        <span>Sign In to Team Workspace</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>

                {/* Team Quick-Select Directory (Pre-fills username only — password required) */}
                {staffAccounts.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                        SDM Team Directory
                      </span>
                      <span style={{ fontSize: '10px', color: '#a5b4fc', fontFamily: 'var(--font-mono)' }}>
                        Select to prefill email
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '148px', overflowY: 'auto' }}>
                      {staffAccounts.map(staff => (
                        <button
                          key={staff.id}
                          type="button"
                          onClick={() => handleSelectStaffAccount(staff)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            width: '100%',
                            textAlign: 'left',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <div style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              background: 'rgba(99, 102, 241, 0.22)',
                              color: '#a5b4fc',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '11px',
                              fontWeight: 700,
                              flexShrink: 0
                            }}>
                              {staff.name.slice(0, 1)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {staff.name}
                              </div>
                              <div style={{ fontSize: '10px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {staff.role}
                              </div>
                            </div>
                          </div>
                          <ArrowRightCircle size={14} color="#a5b4fc" style={{ flexShrink: 0 }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          )}

          {/* =================================================================
              METHOD 2: EMAIL ONE-TIME PASSCODE (OTP)
              ================================================================= */}
          {authMethod === 'otp' && (
            !otpSent ? (
              <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>
                    {loginMode === 'admin' ? 'Registered Admin Email' : 'Work Email Address'}
                  </label>
                  <div className="input-with-icon">
                    <Mail size={16} className="input-icon" />
                    <input
                      id="otp-email-input"
                      type="text"
                      required
                      className="form-control"
                      style={{ paddingLeft: '38px' }}
                      placeholder={loginMode === 'admin' ? adminEmail : 'david.miller@sdmsoftware.com'}
                      value={otpEmail}
                      onChange={(e) => setOtpEmail(e.target.value)}
                    />
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    We will send a one-time 6-digit verification code to confirm your identity.
                  </span>
                </div>

                <button
                  id="send-otp-btn"
                  type="submit"
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px', fontSize: '13.5px' }}
                >
                  <Send size={15} />
                  <span>Send One-Time Passcode</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Enter the 6-digit code sent to <strong style={{ color: '#fff' }}>{otpTargetAccount?.email}</strong>
                </div>

                <div className="otp-digit-grid" onPaste={handleOtpPaste}>
                  {otpDigits.map((d, i) => (
                    <input
                      key={i}
                      ref={(el) => (otpInputRefs.current[i] = el)}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={d}
                      onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Backspace' && !otpDigits[i] && i > 0) {
                          otpInputRefs.current[i - 1]?.focus();
                        }
                      }}
                      className="otp-digit-box"
                      aria-label={`Verification digit ${i + 1}`}
                    />
                  ))}
                </div>

                <button
                  id="verify-otp-btn"
                  type="submit"
                  className="btn-primary"
                  disabled={isAuthenticating}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px', fontSize: '13.5px' }}
                >
                  <ShieldCheck size={16} />
                  <span>Verify Code & Sign In</span>
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px' }}>
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); clearFeedback(); }}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={otpResendTimer > 0}
                    onClick={handleSendOtp}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: otpResendTimer > 0 ? 'var(--text-muted)' : '#60a5fa',
                      cursor: otpResendTimer > 0 ? 'default' : 'pointer',
                      fontWeight: 600
                    }}
                  >
                    {otpResendTimer > 0 ? `Resend in ${otpResendTimer}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            )
          )}

          {/* =================================================================
              METHOD 3: EXECUTIVE / WORKSPACE SECURITY PIN
              ================================================================= */}
          {authMethod === 'pin' && (
            <form onSubmit={handleVerifyPin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ textAlign: 'center', padding: '6px 0' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: '50%', background: 'rgba(37, 99, 235, 0.14)', border: '1px solid rgba(37, 99, 235, 0.35)', marginBottom: 8 }}>
                  <Fingerprint size={20} color="#60a5fa" />
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Enter your 6-digit SDM security passkey PIN
                </div>
              </div>

              <div className="otp-digit-grid">
                {pinDigits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (pinInputRefs.current[i] = el)}
                    type="password"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handlePinDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(i, e)}
                    className="otp-digit-box"
                    aria-label={`Security PIN digit ${i + 1}`}
                  />
                ))}
              </div>

              <button
                id="verify-pin-btn"
                type="submit"
                className="btn-primary"
                disabled={isAuthenticating}
                style={{ width: '100%', justifyContent: 'center', padding: '12px', fontSize: '13.5px' }}
              >
                <Lock size={15} />
                <span>Unlock SDM Workspace</span>
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {/* =================================================================
              METHOD 4: CORPORATE SSO (OAuth via Supabase)
              ================================================================= */}
          {authMethod === 'sso' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: 4 }}>
                Sign in using your organization identity provider via Supabase Auth.
              </p>

              <button
                id="sso-google-btn"
                type="button"
                className="sso-provider-btn"
                disabled={Boolean(ssoLoadingProvider)}
                onClick={() => handleSsoLogin('google', 'Google Workspace')}
              >
                <Globe size={16} color="#38bdf8" />
                <span>{ssoLoadingProvider === 'google' ? 'Connecting...' : 'Continue with Google Workspace'}</span>
              </button>

              <button
                id="sso-microsoft-btn"
                type="button"
                className="sso-provider-btn"
                disabled={Boolean(ssoLoadingProvider)}
                onClick={() => handleSsoLogin('azure', 'Microsoft 365')}
              >
                <Shield size={16} color="#60a5fa" />
                <span>{ssoLoadingProvider === 'azure' ? 'Connecting...' : 'Continue with Microsoft 365 / Entra ID'}</span>
              </button>

              <button
                id="sso-github-btn"
                type="button"
                className="sso-provider-btn"
                disabled={Boolean(ssoLoadingProvider)}
                onClick={() => handleSsoLogin('github', 'GitHub Enterprise')}
              >
                <Code2 size={16} color="#a5b4fc" />
                <span>{ssoLoadingProvider === 'github' ? 'Connecting...' : 'Continue with GitHub Enterprise'}</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, background: 'rgba(37, 99, 235, 0.08)', border: '1px solid rgba(37, 99, 235, 0.2)', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <Info size={14} color="#60a5fa" style={{ flexShrink: 0 }} />
                <span>
                  {isSupabaseConfigured
                    ? 'Supabase Auth connected. Enable OAuth providers in your Supabase dashboard under Authentication → Providers.'
                    : 'Supabase OAuth not detected. Use Password, Email OTP, or Quick PIN methods.'}
                </span>
              </div>
            </div>
          )}

          {/* Collapsible Demo Credentials Reference */}
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginTop: 4 }}>
            <button
              type="button"
              onClick={() => setShowDemoCreds(prev => !prev)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '8px 12px',
                color: 'var(--text-secondary)',
                fontSize: '11.5px',
                cursor: 'pointer'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <Info size={13} color="#60a5fa" />
                Default Access Credentials
              </span>
              {showDemoCreds ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showDemoCreds && (
              <div style={{ marginTop: 8, padding: '10px 12px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', fontSize: '11px', fontFamily: 'var(--font-mono)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>
                  <span style={{ color: '#60a5fa', fontWeight: 700 }}>Super Admin:</span>{' '}
                  <span style={{ color: '#e2e8f0' }}>admin</span> / <span style={{ color: '#34d399' }}>SDM@Admin2026</span>
                </div>
                <div>
                  <span style={{ color: '#a5b4fc', fontWeight: 700 }}>Team Member:</span>{' '}
                  <span style={{ color: '#e2e8f0' }}>david.miller</span> / <span style={{ color: '#34d399' }}>SDM@Team2026</span>
                </div>
                <div>
                  <span style={{ color: '#fbbf24', fontWeight: 700 }}>Quick Security PIN:</span>{' '}
                  <span style={{ color: '#e2e8f0' }}>202601</span>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '10px', marginTop: 2 }}>
                  Change these immediately inside Settings → Security after initial deployment.
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ textAlign: 'center', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              SDM ERP • RBAC & AUDIT ACTIVE
            </span>
            <button
              type="button"
              onClick={() => { setRequestSubmitted(false); setShowRequestModal(true); }}
              style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
            >
              New employee? Request access
            </button>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="modal-overlay" onClick={() => setShowForgotModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h3>Reset Account Password</h3>
              <button className="modal-close-btn" onClick={() => setShowForgotModal(false)}><X size={18} /></button>
            </div>
            {forgotSubmitted ? (
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <CheckCircle2 size={36} color="#10b981" style={{ marginBottom: 10 }} />
                <p style={{ color: '#e2e8f0', fontSize: '13.5px', fontWeight: 600 }}>Recovery Request Processed</p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '12px', marginTop: 6 }}>
                  If <strong>{forgotEmail}</strong> matches an SDM account, reset instructions have been sent (or ask your Super Admin to reset your password in Settings → Staff Accounts).
                </p>
                <button className="btn-primary" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={() => setShowForgotModal(false)}>
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Enter your SDM work email address to receive password recovery instructions.
                </p>
                <input
                  type="email"
                  required
                  className="form-control"
                  placeholder="name@sdmsoftware.com"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowForgotModal(false)}>Cancel</button>
                  <button type="submit" className="btn-primary">Send Reset Link</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Request Access Modal */}
      {showRequestModal && (
        <div className="modal-overlay" onClick={() => setShowRequestModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3>Request SDM Workspace Access</h3>
              <button className="modal-close-btn" onClick={() => setShowRequestModal(false)}><X size={18} /></button>
            </div>
            {requestSubmitted ? (
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <CheckCircle2 size={36} color="#10b981" style={{ marginBottom: 10 }} />
                <p style={{ color: '#e2e8f0', fontSize: '13.5px', fontWeight: 600 }}>Access Request Submitted</p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '12px', marginTop: 6 }}>
                  Your onboarding request for <strong>{requestForm.name}</strong> has been logged for Super Admin approval in the audit trail.
                </p>
                <button className="btn-primary" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={() => setShowRequestModal(false)}>
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleAccessRequestSubmit} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Full Name</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    placeholder="e.g. Alex Rivera"
                    value={requestForm.name}
                    onChange={(e) => setRequestForm({ ...requestForm, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Work Email</label>
                  <input
                    type="email"
                    required
                    className="form-control"
                    placeholder="alex.rivera@sdmsoftware.com"
                    value={requestForm.email}
                    onChange={(e) => setRequestForm({ ...requestForm, email: e.target.value })}
                  />
                </div>
                <div className="form-grid-responsive">
                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Department</label>
                    <select
                      className="form-control"
                      value={requestForm.department}
                      onChange={(e) => setRequestForm({ ...requestForm, department: e.target.value })}
                    >
                      <option>Software Engineering</option>
                      <option>Quality Assurance</option>
                      <option>DevOps & Cloud</option>
                      <option>Product & Design</option>
                      <option>Finance & Operations</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Role</label>
                    <input
                      type="text"
                      className="form-control"
                      value={requestForm.role}
                      onChange={(e) => setRequestForm({ ...requestForm, role: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Reason / Projects Needed</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Which SDM projects or client trackers do you need access to?"
                    value={requestForm.reason}
                    onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowRequestModal(false)}>Cancel</button>
                  <button type="submit" className="btn-primary">Submit Request</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
