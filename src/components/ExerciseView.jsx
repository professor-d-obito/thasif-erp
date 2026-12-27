import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Dumbbell,
  Flame,
  Target,
  Activity,
  X,
  Info,
  Trash2
} from 'lucide-react';
import { playChime, playSuccess } from '../utils/audio';
import {
  supabase,
  isSupabaseConfigured,
  fetchExercisesFromSupabase,
  upsertExerciseToSupabase,
  deleteExerciseFromSupabase
} from '../utils/supabaseClient';

const STORAGE_KEY = 'sdm_erp_exercises_v1';
const LOGS_KEY = 'sdm_erp_exercise_logs_v1';

/**
 * Crisp minimal Apple-style SVG movement icons (44x44 small badges)
 * Zero external image dependencies — works offline & in Light/Dark Mode.
 */
function ExerciseIcon({ type, size = 24 }) {
  const stroke = 'currentColor';
  switch (type) {
    case 'press':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <rect x="4" y="19" width="20" height="2.4" rx="1.2" fill={stroke} opacity="0.35" />
          <path d="M9 17 L9 10 M19 17 L19 10" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <rect x="4.5" y="7" width="3" height="6" rx="1" fill={stroke} />
          <rect x="20.5" y="7" width="3" height="6" rx="1" fill={stroke} />
          <line x1="7.5" y1="10" x2="20.5" y2="10" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'shoulder':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="9.5" r="2.6" stroke={stroke} strokeWidth="1.8" />
          <path d="M14 13 V22 M14 14 L8 11 V6.5 M14 14 L20 11 V6.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="5.5" y="4.5" width="5" height="2.6" rx="1" fill={stroke} />
          <rect x="17.5" y="4.5" width="5" height="2.6" rx="1" fill={stroke} />
        </svg>
      );
    case 'curl':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="12" cy="7.5" r="2.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M12 10.5 V21 M12 13 L15 17 L19.5 13" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="17.5" y="9.5" width="5.5" height="2.6" rx="1" fill={stroke} transform="rotate(-15 17.5 9.5)" />
        </svg>
      );
    case 'row':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="19" cy="8.5" r="2.3" stroke={stroke} strokeWidth="1.8" />
          <path d="M17.2 10.5 L10 15.5 L8 22 M14 13 L14 19.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="10.8" y="19" width="6.4" height="2.8" rx="1.2" fill={stroke} />
        </svg>
      );
    case 'squat':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="6.5" r="2.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M14 9.5 L11 15 L15.5 17.5 L13.5 23 M11 15 L8.5 23" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.5 11.5 H17.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'deadlift':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="18.5" cy="9" r="2.4" stroke={stroke} strokeWidth="1.8" />
          <path d="M16.5 10.8 L10 15.5 L10 22.5 M14.5 12.2 L16.5 19.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="13" y="19.5" width="7" height="3" rx="1.2" fill={stroke} />
        </svg>
      );
    case 'pushup':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="20.5" cy="11.5" r="2.3" stroke={stroke} strokeWidth="1.8" />
          <path d="M4.5 18 L18.5 13.2 M18 14 L18.5 20.5 M5.5 18 L4 20.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="3" y1="21.5" x2="25" y2="21.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
        </svg>
      );
    case 'pullup':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <line x1="4" y1="5.5" x2="24" y2="5.5" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="14" cy="11.5" r="2.3" stroke={stroke} strokeWidth="1.8" />
          <path d="M10 5.5 L11.5 12 L14 14 L16.5 12 L18 5.5 M14 14 V22 M14 22 L11.5 24 M14 22 L16.5 24" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'plank':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="21" cy="13.5" r="2.2" stroke={stroke} strokeWidth="1.8" />
          <path d="M5 17.5 L19 15 M18.5 15.5 L18.5 19.5 H21" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="3" y1="20.5" x2="25" y2="20.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
        </svg>
      );
    case 'dip':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <line x1="4" y1="14" x2="10.5" y2="14" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.4" />
          <line x1="17.5" y1="14" x2="24" y2="14" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.4" />
          <circle cx="14" cy="8" r="2.3" stroke={stroke} strokeWidth="1.8" />
          <path d="M14 10.5 V18.5 M14 12 L9 14 M14 12 L19 14 M14 18.5 L12.5 23 M14 18.5 L15.5 23" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'lunge':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="6.5" r="2.3" stroke={stroke} strokeWidth="1.8" />
          <path d="M14 9.5 V15.5 L19 18 L18.5 23 M14 15.5 L9.5 19 L7.5 23" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return <Dumbbell size={size - 2} strokeWidth={1.6} />;
  }
}

const INITIAL_EXERCISES = [
  // DUMBBELL MUSCLE GAIN EXERCISES
  {
    id: 'EX-DB-01',
    name: 'Dumbbell Floor / Bench Press',
    equipment: 'Dumbbells',
    muscle: 'Chest',
    difficulty: 'Beginner',
    sets: 4,
    reps: '8–12',
    restSec: 90,
    iconType: 'press',
    accentBg: 'rgba(0, 113, 227, 0.10)',
    accentColor: '#0071E3',
    cues: 'Keep elbows at 45°, lower dumbbells slowly for 2 seconds, squeeze chest hard at the top without locking out.'
  },
  {
    id: 'EX-DB-02',
    name: 'Dumbbell Overhead Shoulder Press',
    equipment: 'Dumbbells',
    muscle: 'Shoulders',
    difficulty: 'Beginner',
    sets: 4,
    reps: '8–10',
    restSec: 90,
    iconType: 'shoulder',
    accentBg: 'rgba(88, 86, 214, 0.10)',
    accentColor: '#5856D6',
    cues: 'Brace core and glutes, press straight overhead until biceps align with ears, control the descent to chin level.'
  },
  {
    id: 'EX-DB-03',
    name: 'Bent-Over Dumbbell Row',
    equipment: 'Dumbbells',
    muscle: 'Back',
    difficulty: 'Intermediate',
    sets: 4,
    reps: '10–12',
    restSec: 90,
    iconType: 'row',
    accentBg: 'rgba(27, 94, 32, 0.10)',
    accentColor: '#1B5E20',
    cues: 'Hinge hips back with a flat spine, pull dumbbells toward your lower ribs, pause 1 second at peak contraction.'
  },
  {
    id: 'EX-DB-04',
    name: 'Dumbbell Goblet Squat',
    equipment: 'Dumbbells',
    muscle: 'Legs',
    difficulty: 'Beginner',
    sets: 4,
    reps: '10–15',
    restSec: 90,
    iconType: 'squat',
    accentBg: 'rgba(230, 81, 0, 0.10)',
    accentColor: '#E65100',
    cues: 'Hold one heavy dumbbell vertically at chest height, keep chest tall, squat deep with knees tracking over toes.'
  },
  {
    id: 'EX-DB-05',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    equipment: 'Dumbbells',
    muscle: 'Legs',
    difficulty: 'Intermediate',
    sets: 3,
    reps: '10–12',
    restSec: 90,
    iconType: 'deadlift',
    accentBg: 'rgba(198, 40, 40, 0.10)',
    accentColor: '#C62828',
    cues: 'Soft bend in knees, slide dumbbells down thighs by pushing hips back until deep hamstring stretch, drive hips forward.'
  },
  {
    id: 'EX-DB-06',
    name: 'Incline Dumbbell Bicep Curl',
    equipment: 'Dumbbells',
    muscle: 'Arms',
    difficulty: 'Beginner',
    sets: 3,
    reps: '10–12',
    restSec: 60,
    iconType: 'curl',
    accentBg: 'rgba(0, 113, 227, 0.10)',
    accentColor: '#0071E3',
    cues: 'Pin elbows to your sides, curl with palms up and avoid swinging your torso, lower slowly to full stretch.'
  },
  {
    id: 'EX-DB-07',
    name: 'Dumbbell Lateral Raise',
    equipment: 'Dumbbells',
    muscle: 'Shoulders',
    difficulty: 'Beginner',
    sets: 3,
    reps: '12–15',
    restSec: 60,
    iconType: 'shoulder',
    accentBg: 'rgba(88, 86, 214, 0.10)',
    accentColor: '#5856D6',
    cues: 'Lead with your elbows slightly ahead of your torso up to shoulder height, keep traps relaxed, slow tempo down.'
  },
  {
    id: 'EX-DB-08',
    name: 'Overhead Dumbbell Tricep Extension',
    equipment: 'Dumbbells',
    muscle: 'Arms',
    difficulty: 'Beginner',
    sets: 3,
    reps: '10–12',
    restSec: 60,
    iconType: 'press',
    accentBg: 'rgba(0, 113, 227, 0.10)',
    accentColor: '#0071E3',
    cues: 'Cup one dumbbell overhead with both hands, keep elbows tucked forward, bend behind head and extend cleanly.'
  },

  // BODYWEIGHT-ONLY MUSCLE GAIN EXERCISES
  {
    id: 'EX-BW-01',
    name: 'Standard Push-Ups',
    equipment: 'Bodyweight',
    muscle: 'Chest',
    difficulty: 'Beginner',
    sets: 4,
    reps: '12–20',
    restSec: 60,
    iconType: 'pushup',
    accentBg: 'rgba(27, 94, 32, 0.10)',
    accentColor: '#1B5E20',
    cues: 'Straight body line from head to heels, hands slightly wider than shoulders, chest taps near floor every rep.'
  },
  {
    id: 'EX-BW-02',
    name: 'Diamond Push-Ups',
    equipment: 'Bodyweight',
    muscle: 'Arms',
    difficulty: 'Intermediate',
    sets: 3,
    reps: '8–15',
    restSec: 60,
    iconType: 'pushup',
    accentBg: 'rgba(0, 113, 227, 0.10)',
    accentColor: '#0071E3',
    cues: 'Form a diamond with thumbs and index fingers under chest to overload triceps and inner pectorals.'
  },
  {
    id: 'EX-BW-03',
    name: 'Pull-Ups / Chin-Ups',
    equipment: 'Bodyweight',
    muscle: 'Back',
    difficulty: 'Intermediate',
    sets: 4,
    reps: '6–12',
    restSec: 120,
    iconType: 'pullup',
    accentBg: 'rgba(27, 94, 32, 0.10)',
    accentColor: '#1B5E20',
    cues: 'Dead-hang start, pull elbows down into back pockets until chin clears the bar, control full eccentric stretch.'
  },
  {
    id: 'EX-BW-04',
    name: 'Pike Push-Ups',
    equipment: 'Bodyweight',
    muscle: 'Shoulders',
    difficulty: 'Intermediate',
    sets: 3,
    reps: '8–12',
    restSec: 75,
    iconType: 'dip',
    accentBg: 'rgba(88, 86, 214, 0.10)',
    accentColor: '#5856D6',
    cues: 'Form an inverted V with hips high, lower the crown of your head forward past fingertips, press straight back up.'
  },
  {
    id: 'EX-BW-05',
    name: 'Bulgarian Split Squat (Bodyweight)',
    equipment: 'Bodyweight',
    muscle: 'Legs',
    difficulty: 'Intermediate',
    sets: 3,
    reps: '10–12 / leg',
    restSec: 75,
    iconType: 'lunge',
    accentBg: 'rgba(230, 81, 0, 0.10)',
    accentColor: '#E65100',
    cues: 'Elevate rear foot on a bench or sofa, lower back knee softly under control, drive up through front heel.'
  },
  {
    id: 'EX-BW-06',
    name: 'Bodyweight Tempo Squats',
    equipment: 'Bodyweight',
    muscle: 'Legs',
    difficulty: 'Beginner',
    sets: 4,
    reps: '15–20',
    restSec: 60,
    iconType: 'squat',
    accentBg: 'rgba(230, 81, 0, 0.10)',
    accentColor: '#E65100',
    cues: 'Take 3 full seconds on the way down, pause 1 second at the bottom for maximum muscle tension without weights.'
  },
  {
    id: 'EX-BW-07',
    name: 'Bench / Chair Dips',
    equipment: 'Bodyweight',
    muscle: 'Arms',
    difficulty: 'Beginner',
    sets: 3,
    reps: '12–15',
    restSec: 60,
    iconType: 'dip',
    accentBg: 'rgba(0, 113, 227, 0.10)',
    accentColor: '#0071E3',
    cues: 'Keep hips close to bench edge, lower until elbows hit 90°, press up powerfully focusing on triceps.'
  },
  {
    id: 'EX-BW-08',
    name: 'Forearm Plank Hold',
    equipment: 'Bodyweight',
    muscle: 'Core',
    difficulty: 'Beginner',
    sets: 3,
    reps: '45–60s',
    restSec: 45,
    iconType: 'plank',
    accentBg: 'rgba(198, 40, 40, 0.10)',
    accentColor: '#C62828',
    cues: 'Tuck pelvis slightly under, squeeze quads and abs, keep neck neutral and breathe steadily throughout.'
  }
];

const MUSCLE_FILTERS = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default function ExerciseView({ addAuditLog = () => {}, companyConfig = {} }) {
  const [exercises, setExercises] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_EXERCISES;
    } catch {
      return INITIAL_EXERCISES;
    }
  });

  const [completedToday, setCompletedToday] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOGS_KEY) || '{}');
      return Array.isArray(saved[todayKey()]) ? saved[todayKey()] : [];
    } catch {
      return [];
    }
  });

  const [equipmentFilter, setEquipmentFilter] = useState('All'); // All | Dumbbells | Bodyweight
  const [muscleFilter, setMuscleFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Rest timer state
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerPreset, setTimerPreset] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  // Add exercise form
  const [newForm, setNewForm] = useState({
    name: '',
    equipment: 'Dumbbells',
    muscle: 'Chest',
    difficulty: 'Beginner',
    sets: 3,
    reps: '10–12',
    restSec: 60,
    cues: ''
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(exercises));
    } catch {
      // ignore storage errors
    }
  }, [exercises]);

  // Direct Supabase hydration + Realtime sync for Exercises (APK & Web)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let isMounted = true;

    const loadExercises = async () => {
      const res = await fetchExercisesFromSupabase();
      if (isMounted && res.ok && Array.isArray(res.data) && res.data.length > 0) {
        setExercises(res.data);
      }
    };
    loadExercises();

    const ch = supabase
      .channel('sdm-exercises-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'exercises' },
        () => {
          if (isMounted) loadExercises();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    try {
      const allLogs = JSON.parse(localStorage.getItem(LOGS_KEY) || '{}');
      allLogs[todayKey()] = completedToday;
      localStorage.setItem(LOGS_KEY, JSON.stringify(allLogs));
    } catch {
      // ignore storage errors
    }
  }, [completedToday]);

  useEffect(() => {
    if (!timerRunning) return;
    if (timerSeconds <= 0) {
      setTimerRunning(false);
      playSuccess();
      return;
    }
    const id = setInterval(() => setTimerSeconds(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerSeconds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter(ex => {
      if (equipmentFilter !== 'All' && ex.equipment !== equipmentFilter) return false;
      if (muscleFilter !== 'All' && ex.muscle !== muscleFilter) return false;
      if (q && !ex.name.toLowerCase().includes(q) && !ex.muscle.toLowerCase().includes(q) && !ex.equipment.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, equipmentFilter, muscleFilter, search]);

  const toggleDone = (id) => {
    playChime();
    setCompletedToday(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleStartRest = (sec) => {
    playChime();
    setTimerPreset(sec);
    setTimerSeconds(sec);
    setTimerRunning(true);
  };

  const handleAddExercise = (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    playSuccess();
    const isBw = newForm.equipment === 'Bodyweight';
    const created = {
      id: `EX-CUSTOM-${Date.now().toString().slice(-4)}`,
      name: newForm.name.trim(),
      equipment: newForm.equipment,
      muscle: newForm.muscle,
      difficulty: newForm.difficulty,
      sets: Number(newForm.sets) || 3,
      reps: newForm.reps || '10–12',
      restSec: Number(newForm.restSec) || 60,
      iconType: isBw ? 'pushup' : 'dumbbell',
      accentBg: isBw ? 'rgba(27, 94, 32, 0.10)' : 'rgba(0, 113, 227, 0.10)',
      accentColor: isBw ? '#1B5E20' : '#0071E3',
      cues: newForm.cues.trim() || 'Focus on controlled tempo and full range of motion.',
      isCustom: true
    };
    setExercises(prev => [created, ...prev]);
    upsertExerciseToSupabase(created);
    addAuditLog({
      user: companyConfig.leader || 'SDM Admin',
      action: 'EXERCISE_CREATED',
      details: `Added ${created.equipment} exercise '${created.name}' (${created.muscle})`
    });
    setNewForm({ name: '', equipment: 'Dumbbells', muscle: 'Chest', difficulty: 'Beginner', sets: 3, reps: '10–12', restSec: 60, cues: '' });
    setShowAddModal(false);
  };

  const handleDeleteCustom = (id) => {
    playChime();
    setExercises(prev => prev.filter(x => x.id !== id));
    setCompletedToday(prev => prev.filter(x => x !== id));
    deleteExerciseFromSupabase(id);
    if (selectedExercise?.id === id) setSelectedExercise(null);
  };

  const dumbbellCount = exercises.filter(e => e.equipment === 'Dumbbells').length;
  const bodyweightCount = exercises.filter(e => e.equipment === 'Bodyweight').length;
  const completedSets = exercises
    .filter(e => completedToday.includes(e.id))
    .reduce((acc, e) => acc + (Number(e.sets) || 0), 0);
  const pctDone = exercises.length > 0 ? Math.round((completedToday.length / exercises.length) * 100) : 0;

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="page-container" id="exercise-workspace-page">
      {/* Header */}
      <div className="view-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '24px', fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--text-primary)', margin: 0 }}>
              Exercise
            </h2>
            <span className="status-badge s_rank">Muscle Gain</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginTop: 4 }}>
            Structured hypertrophy routines using dumbbells and bodyweight only.
          </p>
        </div>

        <button
          id="add-exercise-btn"
          className="btn-primary"
          onClick={() => { playChime(); setShowAddModal(true); }}
        >
          <Plus size={15} />
          <span>Add Exercise</span>
        </button>
      </div>

      {/* KPI Metric Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)', fontSize: '12.5px', fontWeight: 500 }}>
            <span>Total Exercises</span>
            <Dumbbell size={16} color="var(--text-muted)" />
          </div>
          <div className="kpi-value">{exercises.length}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {dumbbellCount} Dumbbells · {bodyweightCount} Bodyweight
          </div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)', fontSize: '12.5px', fontWeight: 500 }}>
            <span>Completed Today</span>
            <CheckCircle2 size={16} color="var(--status-success-text, #1B5E20)" />
          </div>
          <div className="kpi-value">{completedToday.length}/{exercises.length}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {pctDone}% daily checklist
          </div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)', fontSize: '12.5px', fontWeight: 500 }}>
            <span>Sets Logged Today</span>
            <Flame size={16} color="var(--status-warning-text, #E65100)" />
          </div>
          <div className="kpi-value">{completedSets}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Target: 16–24 hard sets / session
          </div>
        </div>

        {/* Built-in Compact Rest Timer Card */}
        <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)', fontSize: '12.5px', fontWeight: 500 }}>
            <span>Rest Timer</span>
            <Timer size={16} color="var(--accent-crimson)" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className="kpi-value" style={{ fontFamily: 'var(--font-mono)', marginTop: 4, fontSize: 'clamp(19px, 5vw, 24px)' }}>
              {formatTime(timerSeconds)}
            </div>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0 8px', height: 28, minWidth: 28 }}
                onClick={() => { playChime(); setTimerRunning(r => !r); }}
                title={timerRunning ? 'Pause' : 'Start'}
              >
                {timerRunning ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0 8px', height: 28, minWidth: 28 }}
                onClick={() => { playChime(); setTimerRunning(false); setTimerSeconds(timerPreset); }}
                title="Reset"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            {[60, 90, 120].map(sec => (
              <button
                key={sec}
                type="button"
                onClick={() => handleStartRest(sec)}
                style={{
                  flex: 1,
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  padding: '3px 0',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                  background: timerPreset === sec && timerRunning ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                  color: timerPreset === sec && timerRunning ? 'var(--accent-crimson)' : 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="glass-panel" style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          {/* Segmented Equipment Filter */}
          <div style={{ display: 'inline-flex', background: 'var(--bg-subtle)', padding: 3, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
            {['All', 'Dumbbells', 'Bodyweight'].map(tab => {
              const active = equipmentFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => { playChime(); setEquipmentFilter(tab); }}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 6,
                    border: 'none',
                    background: active ? 'var(--bg-card)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontSize: '12.5px',
                    fontWeight: active ? 600 : 500,
                    boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    cursor: 'pointer'
                  }}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div style={{ position: 'relative', flex: '1 1 100%', width: '100%' }}>
            <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: 32, height: 34, fontSize: '13px' }}
              placeholder="Search exercise or muscle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Muscle Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {MUSCLE_FILTERS.map(m => {
            const active = muscleFilter === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => { playChime(); setMuscleFilter(m); }}
                style={{
                  padding: '5px 12px',
                  borderRadius: 9999,
                  fontSize: '12px',
                  fontWeight: 500,
                  border: `1px solid ${active ? 'var(--accent-crimson)' : 'var(--border-subtle)'}`,
                  background: active ? 'var(--accent-tint)' : 'transparent',
                  color: active ? 'var(--accent-crimson)' : 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercise Cards Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
        gap: 14
      }}>
        {filtered.map(ex => {
          const isDone = completedToday.includes(ex.id);
          return (
            <div
              key={ex.id}
              className="glass-panel"
              style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                opacity: isDone ? 0.78 : 1,
                borderColor: isDone ? 'rgba(27, 94, 32, 0.25)' : 'var(--border-subtle)',
                transition: 'var(--transition-smooth)'
              }}
            >
              {/* Top Row: Small Exercise Icon + Name + Done Checkbox */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: ex.accentBg || 'var(--accent-tint)',
                    color: ex.accentColor || 'var(--accent-crimson)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <ExerciseIcon type={ex.iconType} size={24} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    textDecoration: isDone ? 'line-through' : 'none',
                    lineHeight: 1.3
                  }}>
                    {ex.name}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                    <span className={`status-badge ${ex.equipment === 'Dumbbells' ? 's_rank' : 'paid'}`}>
                      {ex.equipment}
                    </span>
                    <span className="status-badge">
                      {ex.muscle}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleDone(ex.id)}
                  title={isDone ? 'Mark incomplete' : 'Mark completed'}
                  aria-label={`Toggle ${ex.name} done`}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 2,
                    cursor: 'pointer',
                    color: isDone ? 'var(--status-success-text, #1B5E20)' : 'var(--text-muted)',
                    flexShrink: 0
                  }}
                >
                  {isDone ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                </button>
              </div>

              {/* Sets / Reps / Rest */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 8,
                padding: '9px 10px',
                borderRadius: 8,
                background: 'var(--bg-subtle)',
                fontSize: '11.5px',
                fontVariantNumeric: 'tabular-nums'
              }}>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Sets</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ex.sets}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Reps</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ex.reps}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Rest</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{ex.restSec}s</div>
                </div>
              </div>

              {/* Form cue snippet */}
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                {ex.cues}
              </p>

              {/* Footer Actions */}
              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1, fontSize: '12px', padding: '5px 10px', height: 30 }}
                  onClick={() => handleStartRest(ex.restSec)}
                >
                  <Timer size={13} />
                  <span>Start {ex.restSec}s Rest</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '12px', padding: '5px 9px', height: 30 }}
                  onClick={() => setSelectedExercise(ex)}
                  title="Exercise details"
                >
                  <Info size={13} />
                </button>
                {ex.isCustom && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '12px', padding: '5px 9px', height: 30, color: 'var(--status-danger-text, #C62828)' }}
                    onClick={() => handleDeleteCustom(ex.id)}
                    title="Delete custom exercise"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
          No exercises match your filters. Try clearing the search or selecting <strong>All</strong>.
        </div>
      )}

      {/* Detail Modal */}
      {selectedExercise && (
        <div className="modal-overlay" onClick={() => setSelectedExercise(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: selectedExercise.accentBg || 'var(--accent-tint)',
                  color: selectedExercise.accentColor || 'var(--accent-crimson)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <ExerciseIcon type={selectedExercise.iconType} size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>{selectedExercise.name}</h3>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    {selectedExercise.equipment} · {selectedExercise.muscle} · {selectedExercise.difficulty}
                  </div>
                </div>
              </div>
              <button className="action-icon-btn" onClick={() => setSelectedExercise(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, fontSize: '13px' }}>
                <span className="status-badge s_rank"><Target size={12} /> {selectedExercise.sets} sets × {selectedExercise.reps}</span>
                <span className="status-badge"><Activity size={12} /> Rest {selectedExercise.restSec}s</span>
              </div>
              <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                <strong style={{ color: 'var(--text-primary)' }}>Form Cues: </strong>
                {selectedExercise.cues}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '10px 12px', borderRadius: 8 }}>
                Progressive overload tip: Once you hit the top of the rep range cleanly on all sets, add 1–2 reps next session (or increase dumbbell weight by 2.5–5 lb).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Exercise Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 600 }}>Add Exercise</h3>
              <button className="action-icon-btn" onClick={() => setShowAddModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddExercise} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600 }}>Exercise Name</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  placeholder="e.g. Bulgarian Split Squat (Dumbbells)"
                  value={newForm.name}
                  onChange={e => setNewForm({ ...newForm, name: e.target.value })}
                />
              </div>
              <div className="form-grid-responsive">
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Equipment</label>
                  <select className="form-control" value={newForm.equipment} onChange={e => setNewForm({ ...newForm, equipment: e.target.value })}>
                    <option value="Dumbbells">Dumbbells</option>
                    <option value="Bodyweight">Bodyweight</option>
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Muscle Group</label>
                  <select className="form-control" value={newForm.muscle} onChange={e => setNewForm({ ...newForm, muscle: e.target.value })}>
                    {MUSCLE_FILTERS.filter(m => m !== 'All').map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Sets</label>
                  <input type="number" min={1} max={12} className="form-control" value={newForm.sets} onChange={e => setNewForm({ ...newForm, sets: e.target.value })} />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Reps</label>
                  <input type="text" className="form-control" value={newForm.reps} onChange={e => setNewForm({ ...newForm, reps: e.target.value })} />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Rest (s)</label>
                  <input type="number" min={15} max={300} className="form-control" value={newForm.restSec} onChange={e => setNewForm({ ...newForm, restSec: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600 }}>Form Cues</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Tempo, posture, breathing notes..."
                  value={newForm.cues}
                  onChange={e => setNewForm({ ...newForm, cues: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Exercise</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
