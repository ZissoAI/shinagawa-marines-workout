/* =========================================================
   PULSE Exercise Illustration Library (Athletic SVG Icons)
   Designed to scale cleanly and adapt to phase glow colors
   ========================================================= */

(() => {
  const EXERCISES = [
    {
      id: "badminton",
      name: "フットワーク・ノック",
      category: "バドミントン",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 42l22-26 8 8-26 22z" fill="currentColor" fill-opacity="0.14"/>
        <path d="M26 37l18-17M30 41l17-18"/>
        <circle cx="20" cy="46" r="6.5" fill="currentColor" fill-opacity="0.35"/>
        <path d="M12 56h18M36 52l14-6" stroke-opacity="0.45"/>
      </svg>`,
    },
    {
      id: "sidestep",
      name: "チャイナステップ",
      category: "バドミントン",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="12" r="5" fill="currentColor" stroke="none"/>
        <path d="M32 20v14l-12 7 2 11M32 34l12 7-2 11"/>
        <path d="M20 26h24"/>
        <path d="M10 38l-4 4 4 4M54 38l4 4-4 4" stroke-opacity="0.55"/>
      </svg>`,
    },
    {
      id: "squat",
      name: "スクワット",
      category: "下半身",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="12" r="5.5" fill="currentColor" stroke="none"/>
        <path d="M22 26h20"/>
        <path d="M32 20v14l-11 7 3 13"/>
        <path d="M32 34l11 7-3 13"/>
        <path d="M18 54h10M36 54h10" stroke-opacity="0.45"/>
      </svg>`,
    },
    {
      id: "pushup",
      name: "腕立て伏せ",
      category: "上半身",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="49" cy="24" r="5" fill="currentColor" stroke="none"/>
        <path d="M12 43l31-14"/>
        <path d="M43 29l4 15"/>
        <path d="M35 33l2 11"/>
        <path d="M12 43l-3 5"/>
        <path d="M8 50h48" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "plank",
      name: "プランク",
      category: "体幹",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="51" cy="30" r="5" fill="currentColor" stroke="none"/>
        <path d="M13 38h31"/>
        <path d="M44 38v8h7"/>
        <path d="M13 38l-2 8"/>
        <path d="M8 48h48" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "burpee",
      name: "バーピー",
      category: "全身",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="11" r="5" fill="currentColor" stroke="none"/>
        <path d="M32 19v16"/>
        <path d="M32 23l-11-9M32 23l11-9"/>
        <path d="M32 35l-9 13M32 35l9 13"/>
        <path d="M26 54l6-4 6 4" stroke-opacity="0.5"/>
      </svg>`,
    },
    {
      id: "jumping_jack",
      name: "ジャンピングジャック",
      category: "有酸素",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="12" r="5.2" fill="currentColor" stroke="none"/>
        <path d="M32 20v17"/>
        <path d="M32 24l-16-8M32 24l16-8"/>
        <path d="M32 37l-13 17M32 37l13 17"/>
        <path d="M14 27l-3-3M50 27l3-3" stroke-opacity="0.45"/>
      </svg>`,
    },
    {
      id: "climber",
      name: "マウンテンクライマー",
      category: "体幹・有酸素",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="48" cy="22" r="5" fill="currentColor" stroke="none"/>
        <path d="M16 42l26-14"/>
        <path d="M42 28l4 18"/>
        <path d="M29 35l7 4-4 8"/>
        <path d="M16 42l-5 5"/>
        <path d="M8 50h48" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "crunch",
      name: "腹筋クランチ",
      category: "体幹",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="19" cy="24" r="5" fill="currentColor" stroke="none"/>
        <path d="M22 31l12 13h11l6-11"/>
        <path d="M22 31l9-5"/>
        <path d="M51 33l3 13"/>
        <path d="M10 50h46" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "lunge",
      name: "ランジ",
      category: "下半身",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="12" r="5" fill="currentColor" stroke="none"/>
        <path d="M32 20v15"/>
        <path d="M24 27h16"/>
        <path d="M32 35l13 4v14"/>
        <path d="M32 35l-12 10-7 8"/>
        <path d="M10 54h44" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "boxing",
      name: "ボクシング",
      category: "格闘・有酸素",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="28" cy="13" r="5.2" fill="currentColor" stroke="none"/>
        <path d="M28 21l-2 16"/>
        <path d="M28 25l19-3"/>
        <circle cx="50" cy="22" r="3.5" fill="currentColor" stroke="none"/>
        <path d="M28 26l-10 4 4 4"/>
        <path d="M26 37l-9 16M26 37l12 16"/>
      </svg>`,
    },
    {
      id: "jumprope",
      name: "縄跳び",
      category: "有酸素",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="14" r="5" fill="currentColor" stroke="none"/>
        <path d="M32 22v15"/>
        <path d="M32 26l-11 6M32 26l11 6"/>
        <path d="M32 37l-5 12M32 37l5 12"/>
        <path d="M18 33c-8 14 2 24 14 24s22-10 14-24" stroke-opacity="0.55" stroke-dasharray="4 4"/>
      </svg>`,
    },
    {
      id: "high_knees",
      name: "腿上げダッシュ",
      category: "有酸素",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="34" cy="12" r="5" fill="currentColor" stroke="none"/>
        <path d="M33 20l-3 15"/>
        <path d="M32 24l11-4M32 24l-11 5"/>
        <path d="M30 35l13-1 2 11"/>
        <path d="M30 35l-8 18"/>
        <path d="M12 22h7M10 30h6" stroke-opacity="0.45"/>
      </svg>`,
    },
    {
      id: "stretch",
      name: "ストレッチ",
      category: "柔軟",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="28" cy="16" r="5" fill="currentColor" stroke="none"/>
        <path d="M28 24c4 6 4 12 0 18"/>
        <path d="M29 27c7-6 14-8 19-6"/>
        <path d="M28 42l-13 10M28 42l17 10"/>
        <path d="M10 53h44" stroke-opacity="0.4"/>
      </svg>`,
    },
    {
      id: "kettlebell",
      name: "ウェイト",
      category: "筋トレ",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 25v-6a8 8 0 0 1 16 0v6"/>
        <path d="M18 33a14 14 0 0 1 28 0l2 10a10 10 0 0 1-10 12H26a10 10 0 0 1-10-12l2-10z" fill="currentColor" fill-opacity="0.14"/>
        <path d="M27 38h10" stroke-opacity="0.6"/>
      </svg>`,
    },
    {
      id: "rest",
      name: "休憩・呼吸",
      category: "リカバリー",
      svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16 36c6-8 14-8 20 0s14 8 20 0"/>
        <path d="M16 24c6-8 14-8 20 0s14 8 20 0" stroke-opacity="0.5"/>
        <path d="M22 48h20" stroke-opacity="0.35"/>
      </svg>`,
    },
  ];

  const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((ex) => [ex.id, ex]));

  function getExerciseById(id) {
    return EXERCISE_MAP[id] || EXERCISES[0];
  }

  function getExerciseSvg(id) {
    return getExerciseById(id).svg;
  }

  window.PULSE_EXERCISES = {
    list: EXERCISES,
    map: EXERCISE_MAP,
    getById: getExerciseById,
    getSvg: getExerciseSvg,
  };
})();
