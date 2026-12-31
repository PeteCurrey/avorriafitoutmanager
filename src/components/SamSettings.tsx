import { useEffect, useState } from 'react';
import { checkOpenAi } from '../lib/sam/api';
import { MODELS } from '../lib/sam/models';
import { supabase } from '../lib/supabase';
import { formatGBP, type FitoutAiSettings } from '../types/fitout';
import { errorMessage } from '../lib/errors';

interface SamSettingsProps {
  settings: FitoutAiSettings;
  onSave: (patch: Partial<FitoutAiSettings>) => Promise<void>;
}

export function SamSettings({ settings, onSave }: SamSettingsProps) {
  const [notes, setNotes] = useState(settings.notes);
  const [model, setModel] = useState(settings.model);
  const [daily, setDaily] = useState((settings.daily_cap_pence / 100).toFixed(2));
  const [monthly, setMonthly] = useState((settings.monthly_cap_pence / 100).toFixed(2));
  const [spent, setSpent] = useState<number | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const now = new Date();
    void supabase
      .from('fitout_ai_usage')
      .select('cost_pence')
      .gte('created_at', new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString())
      .then(({ data }) => data && setSpent(data.reduce((sum, r) => sum + Number(r.cost_pence), 0)));
  }, []);

  const pence = (v: string) => Math.round(Number(v) * 100);

  return (
    <form
      className="av-card p-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        void onSave({ notes: notes.trim(), model, daily_cap_pence: pence(daily), monthly_cap_pence: pence(monthly) })
          .catch(() => undefined)
          .finally(() => setBusy(false));
      }}
    >
      <div>
        <h2 className="text-sm font-medium">Sam, your AI stores manager</h2>
        <p className="text-xs text-[#5C5E5B] mt-0.5">
          Runs on your own OpenAI key.{spent !== null && ` About ${formatGBP(spent / 100)} spent this month.`}
        </p>
      </div>
      <label className="block text-xs text-[#5C5E5B]">
        What Sam should know and keep in mind
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={6} maxLength={20000} placeholder="For example: brands you prefer, shops to avoid, trade accounts, your budget, or the date you need to be ready." className="block mt-1 w-full av-input p-3 text-base sm:text-sm" />
      </label>
      <div className="grid sm:grid-cols-3 gap-3 text-xs text-[#5C5E5B]">
        <label>
          OpenAI model
          <select value={model} onChange={(e) => setModel(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-2 text-base sm:text-xs">
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Most to spend a day (£)
          <input type="number" inputMode="decimal" min={0} max={1000} step="0.01" required value={daily} onChange={(e) => setDaily(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-3 text-base sm:text-sm" />
        </label>
        <label>
          Most to spend a month (£)
          <input type="number" inputMode="decimal" min={0} max={1000} step="0.01" required value={monthly} onChange={(e) => setMonthly(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-3 text-base sm:text-sm" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            setCheck('Checking…');
            checkOpenAi().then(
              ({ models }) => setCheck(models.includes(settings.model) ? 'Your OpenAI key works.' : 'Your key works, but it can’t use the model you’ve chosen. Pick another.'),
              (err) => setCheck(errorMessage(err))
            );
          }}
          className="min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer"
        >
          Check the OpenAI key
        </button>
        {check && <span role="status" className="text-xs">{check}</span>}
      </div>
    </form>
  );
}
