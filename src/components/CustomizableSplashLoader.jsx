import React, { useState, useEffect, useRef } from 'react';
import { FastForward, X } from 'lucide-react';
import { playChime, playKamuiWarp } from '../utils/audio';
import { getDeviceThemePreference, resolveEffectiveTheme, isDarkThemeName } from '../utils/theme';

export default function CustomizableSplashLoader({
  onLoadingComplete,
  companyConfig = {},
  isPreviewMode = false,
  onClosePreview = () => {}
}) {
  const splashConfig = companyConfig.splashConfig || {
    mediaType: 'macos',
    title: companyConfig.name || 'Software Developer Machine',
    subtitle: companyConfig.subtitle || 'IT Services & Software Engineering ERP',
    logoUrl: companyConfig.logoUrl || '/sdm_logo.svg',
    duration: 1.6,
    accentColor: '#0071E3',
    showProgressBar: true,
    showSteps: true,
    allowSkip: true,
    soundEnabled: false,
    loadingSteps: [
      'Preparing workspace...',
      'Verifying identity & role policies...',
      'Synchronizing sprints & ledgers...',
      'Ready'
    ]
  };

  const isDark = isDarkThemeName(resolveEffectiveTheme(getDeviceThemePreference()));
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const finishedRef = useRef(false);

  const steps = splashConfig.loadingSteps?.length
    ? splashConfig.loadingSteps
    : ['Preparing workspace...', 'Ready'];
  const durationMs = Math.max(900, Math.min(2600, (splashConfig.duration || 1.6) * 1000));

  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      setCurrentStepIdx(Math.min(steps.length - 1, Math.floor((pct / 100) * steps.length)));

      if (elapsed >= durationMs && !finishedRef.current) {
        finishedRef.current = true;
        clearInterval(interval);
        if (splashConfig.soundEnabled) playKamuiWarp();
        setIsFadingOut(true);
        setTimeout(() => {
          if (isPreviewMode) onClosePreview();
          else if (onLoadingComplete) onLoadingComplete();
        }, 280);
      }
    }, 30);

    return () => clearInterval(interval);
  }, [durationMs, steps.length]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    playChime();
    setIsFadingOut(true);
    setTimeout(() => {
      if (isPreviewMode) onClosePreview();
      else if (onLoadingComplete) onLoadingComplete();
    }, 200);
  };

  return (
    <div
      id="customizable-splash-loader-root"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: isPreviewMode ? 999999 : 99999,
        background: isDark ? '#161617' : '#F5F5F7',
        color: isDark ? '#F5F5F7' : '#1D1D1F',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif',
        opacity: isFadingOut ? 0 : 1,
        transition: 'opacity 260ms cubic-bezier(0.25, 0.1, 0.25, 1)'
      }}
    >
      {/* Top Skip / Preview Close */}
      <div style={{ position: 'absolute', top: 20, right: 24, display: 'flex', gap: 8 }}>
        {splashConfig.allowSkip && (
          <button
            id="splash-skip-btn"
            type="button"
            onClick={handleSkip}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: '8px',
              background: isDark ? '#1E1E20' : '#FFFFFF',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'}`,
              color: isDark ? '#A1A1A6' : '#6E6E73',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            <span>Skip</span>
            <FastForward size={13} />
          </button>
        )}
        {isPreviewMode && (
          <button
            type="button"
            onClick={onClosePreview}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: '8px',
              background: '#0071E3',
              border: 'none',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            <X size={13} />
            <span>Close Preview</span>
          </button>
        )}
      </div>

      {/* macOS-style Minimal Center Mark & Progress Pill */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', maxWidth: 360, width: '100%' }}>
        <img
          src={splashConfig.logoUrl || companyConfig.logoUrl || '/sdm_logo.svg'}
          alt="Software Developer Machine"
          style={{
            width: 72,
            height: 72,
            borderRadius: '18px',
            objectFit: 'contain',
            boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.4)' : '0 8px 24px rgba(0, 113, 227, 0.18)',
            marginBottom: 20
          }}
        />

        <h1
          id="splash-system-title"
          style={{
            fontSize: '20px',
            fontWeight: 600,
            letterSpacing: '-0.02em',
            margin: '0 0 4px 0',
            color: isDark ? '#F5F5F7' : '#1D1D1F'
          }}
        >
          {splashConfig.title || companyConfig.name || 'Software Developer Machine'}
        </h1>

        <p
          id="splash-system-subtitle"
          style={{
            fontSize: '13px',
            color: isDark ? '#A1A1A6' : '#6E6E73',
            margin: '0 0 28px 0'
          }}
        >
          {splashConfig.subtitle || 'IT Services & Software Engineering ERP'}
        </p>

        {splashConfig.showProgressBar && (
          <div style={{ width: 220 }}>
            <div style={{
              width: '100%',
              height: 4,
              borderRadius: 9999,
              background: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${progress}%`,
                height: '100%',
                borderRadius: 9999,
                background: isDark ? '#0A84FF' : '#0071E3',
                transition: 'width 60ms linear'
              }} />
            </div>

            {splashConfig.showSteps && (
              <div style={{
                marginTop: 10,
                fontSize: '11.5px',
                color: isDark ? '#86868B' : '#86868B',
                fontVariantNumeric: 'tabular-nums'
              }}>
                {steps[currentStepIdx]}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
