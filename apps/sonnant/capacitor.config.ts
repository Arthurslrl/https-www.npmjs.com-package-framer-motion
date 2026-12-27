import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Identifiant définitif dans les stores : à remplacer par le vôtre AVANT la première publication, jamais après.
  appId: 'fr.sonnant.app',
  appName: 'Sonnant',
  webDir: 'dist',
  backgroundColor: '#f6f7fb',
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_sonnant', iconColor: '#16215B' },
  },
};

export default config;
