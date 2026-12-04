import React from 'react';
import { SettingsButton } from './SettingsModal';

export function ThemeLanguageControls({ className = '' }: { className?: string }) {
  return <SettingsButton className={className} />;
}
