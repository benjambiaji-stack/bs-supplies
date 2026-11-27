import { useTranslation } from 'react-i18next';

export default function DashboardPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-semibold text-slate-800">{t('dashboard.title')}</h1>
      <p className="text-sm text-slate-600">{t('dashboard.placeholder')}</p>
    </div>
  );
}
