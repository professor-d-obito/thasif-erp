import { useMemo } from 'react';

// Subtle macOS-inspired neutral surface presets (no harsh gradients)
export const GRADIENT_PRESETS = [
  { id: 'macos-clean', name: 'macOS Canvas (Clean)', value: 'none' },
  { id: 'apple-tint-blue', name: 'System Blue Whisper', value: 'linear-gradient(180deg, rgba(0, 113, 227, 0.03) 0%, transparent 45%)' },
  { id: 'apple-tint-slate', name: 'Cool Graphite Whisper', value: 'linear-gradient(180deg, rgba(110, 110, 115, 0.04) 0%, transparent 45%)' },
  { id: 'apple-tint-green', name: 'Success Sage Whisper', value: 'linear-gradient(180deg, rgba(27, 94, 32, 0.03) 0%, transparent 45%)' },
  { id: 'apple-tint-amber', name: 'Warm Sand Whisper', value: 'linear-gradient(180deg, rgba(230, 81, 0, 0.025) 0%, transparent 45%)' },
  { id: 'apple-tint-indigo', name: 'Indigo Mist Whisper', value: 'linear-gradient(180deg, rgba(88, 86, 214, 0.03) 0%, transparent 45%)' }
];

// Clean macOS canvas backgrounds (respect Light & Dark mode seamlessly)
export const DEFAULT_MODULE_BACKGROUNDS = {
  dashboard: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  inventory: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  invoicing: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  finance: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  operatives: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  projects: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  notesReminders: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  googleDrive: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  customModules: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  roles: { type: 'gradient', value: 'none', overlayOpacity: 0 },
  settings: { type: 'gradient', value: 'none', overlayOpacity: 0 },
};

/**
 * Hook to retrieve clean surface style for a module container.
 */
export function useModuleTheme(moduleKey, moduleThemes = {}) {
  return useMemo(() => {
    const config = moduleThemes?.[moduleKey] || DEFAULT_MODULE_BACKGROUNDS[moduleKey] || {
      type: 'gradient',
      value: 'none',
      overlayOpacity: 0
    };

    const style = {
      transition: 'background 150ms cubic-bezier(0.25, 0.1, 0.25, 1)',
      position: 'relative'
    };

    // Ignore legacy dark neon gradients saved in old configs so macOS Light Mode stays crisp
    const isLegacyDarkGradient =
      typeof config.value === 'string' &&
      /rgba\(\s*(8|10|12|13|14|15|16|18|20),/.test(config.value);

    if (config.type === 'color' && config.value && !isLegacyDarkGradient) {
      style.backgroundColor = config.value;
      style.backgroundImage = 'none';
    } else if (config.type === 'gradient' && config.value && config.value !== 'none' && !isLegacyDarkGradient) {
      style.backgroundImage = config.value;
    } else if (config.type === 'image' && config.value) {
      const opacity = config.overlayOpacity !== undefined ? config.overlayOpacity : 0.88;
      style.backgroundImage = `linear-gradient(rgba(245, 245, 247, ${opacity}), rgba(245, 245, 247, ${opacity})), url("${config.value}")`;
      style.backgroundSize = 'cover';
      style.backgroundPosition = 'center';
      style.backgroundRepeat = 'no-repeat';
    }

    return {
      style,
      config,
      isCustomized: Boolean(moduleThemes?.[moduleKey]) && !isLegacyDarkGradient
    };
  }, [moduleKey, moduleThemes]);
}
