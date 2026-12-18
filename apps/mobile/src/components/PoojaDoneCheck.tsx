import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { CheckCircle2, UserX } from 'lucide-react-native';
import type { Booking } from '@yagnika/shared';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, Caption, H2 } from '@/components/ui/Text';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useI18n } from '@/providers/I18nProvider';

type Issue = { id: string; status: 'OPEN' | 'CONFIRMED' | 'DISMISSED' };
const OPEN_STATUSES = ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'];

/**
 * From 30 minutes after the start, while the Pandit has not marked the pooja complete: the devotee
 * says it is done (completes the booking) or that the Pandit did not come (a report the team
 * reviews). Also shows the state of an earlier report.
 */
export function PoojaDoneCheck({ booking, onChange }: { booking: Pick<Booking, 'id' | 'status' | 'priest_id' | 'scheduled_start'>; onChange: () => void }) {
  const { t } = useI18n();
  const tr = t.tracker;
  const [issue, setIssue] = useState<Issue | null>(null);
  const [due, setDue] = useState(false);
  const [busy, setBusy] = useState<'done' | 'report' | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setDue(Date.now() >= Date.parse(booking.scheduled_start) + 30 * 60_000);
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [booking.scheduled_start]);

  useEffect(() => {
    void supabase
      .from('booking_issues')
      .select('id, status')
      .eq('booking_id', booking.id)
      .maybeSingle()
      .then(({ data }) => setIssue((data as Issue | null) ?? null));
  }, [booking.id, booking.status]);

  if (issue) {
    const text = issue.status === 'OPEN' ? tr.noShowOpen : issue.status === 'DISMISSED' ? tr.noShowDismissed : tr.noShowConfirmed;
    const tone = issue.status === 'DISMISSED' ? 'info' : 'warn';
    return (
      <Banner tone={tone}>
        <BannerText tone={tone}>{text}</BannerText>
      </Banner>
    );
  }
  if (!due || !booking.priest_id || !OPEN_STATUSES.includes(booking.status)) return null;

  const done = async () => {
    setBusy('done');
    setError(null);
    const { error: e } = await supabase.rpc('confirm_pooja_done', { p_booking_id: booking.id });
    setBusy(null);
    if (e) return setError(errorMessage(e));
    onChange();
  };

  const report = async () => {
    setBusy('report');
    setError(null);
    const { data, error: e } = await supabase.rpc('report_no_show', { p_booking_id: booking.id, p_note: note.trim() || null });
    setBusy(null);
    if (e) return setError(errorMessage(e));
    setAsking(false);
    setIssue(data as Issue);
    onChange();
  };

  return (
    <Card className="mb-3">
      <H2 className="text-base">{tr.doneTitle}</H2>
      <Caption className="mb-3 mt-1">{tr.doneText}</Caption>
      {error ? (
        <Banner tone="error">
          <BannerText tone="error">{error}</BannerText>
        </Banner>
      ) : null}
      <View className="gap-2">
        <Button title={tr.doneYes} icon={CheckCircle2} loading={busy === 'done'} disabled={!!busy} onPress={() => void done()} />
        <Button title={tr.noShowBtn} icon={UserX} variant="outline" disabled={!!busy} onPress={() => setAsking(true)} />
      </View>
      <Sheet visible={asking} onClose={() => setAsking(false)} title={tr.noShowBtn}>
        <Body className="mb-3">{tr.noShowConfirm}</Body>
        <Field placeholder={tr.noShowNote} value={note} onChangeText={setNote} multiline maxLength={500} />
        <Button title={tr.noShowSend} loading={busy === 'report'} onPress={() => void report()} />
      </Sheet>
    </Card>
  );
}
