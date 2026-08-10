'use client';

import { useState, useEffect } from 'react';
import type { Settings } from '@/types';

const SETTINGS_KEY = 'erpconnect-settings';

const defaultSettings: Settings = {
  dhk: {
    url: process.env.NEXT_PUBLIC_DHK_URL || 'https://dehikas2.digitalasiasolusindo.com',
    key: process.env.NEXT_PUBLIC_DHK_KEY || '57d7aaf633158d0',
    secret: process.env.NEXT_PUBLIC_DHK_SECRET || '90cd853be81fae7',
  },
  toko88: {
    url: process.env.NEXT_PUBLIC_TOKO88_URL || 'https://toko88.digitalasiasolusindo.com',
    key: process.env.NEXT_PUBLIC_TOKO88_KEY || '8409b8da7daf5c9',
    secret: process.env.NEXT_PUBLIC_TOKO88_SECRET || '719bf5bcea92c92',
  },
};

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const storedSettings = localStorage.getItem(SETTINGS_KEY);
      if (storedSettings) {
        setSettings(JSON.parse(storedSettings));
      } else {
        setSettings(defaultSettings);
      }
    } catch (error) {
      console.error('Failed to load settings from localStorage', error);
      setSettings(defaultSettings);
    }
    setIsLoaded(true);
  }, []);

  const saveSettings = (newSettings: Settings) => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Failed to save settings to localStorage', error);
    }
  };

  return { settings, saveSettings, isLoaded };
}
