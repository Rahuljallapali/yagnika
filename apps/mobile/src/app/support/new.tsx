import { localized } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, InlineLoader } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { fetchSupportTopics, startSupportThread } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

type Topic = { kind: 'none' } | { kind: 'booking'; id: string } | { kind: 'order'; id: string };

/** New support conversation: subject, message and (optionally) the booking / order it is about. */
export default function NewSupportThread() {
  const { t, fmt, locale } = useI18n();
  const S = t.support;
  const params = useLocalSearchParams<{ bookingId?: string; orderId?: string; code?: string }>();
  const { userId, profile } = useSignedInUser();
  const asPriest = profile?.role === 'PRIEST';
  const topics = useAsync(() => fetchSupportTopics(userId, asPriest), [userId, asPriest], !!userId);

  const [topic, setTopic] = useState<Topic>(
    params.bookingId ? { kind: 'booking', id: params.bookingId } : params.orderId ? { kind: 'order', id: params.orderId } : { kind: 'none' },
  );
  const [subject, setSubject] = useState(
    params.code ? fmt(params.bookingId ? S.subjectBooking : S.subjectOrder, { code: params.code }) : '',
  );
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const chips = useMemo(() => {
    const out: { key: string; label: string; topic: Topic }[] = [{ key: 'none', label: S.aboutNone, topic: { kind: 'none' } }];
    for (const b of topics.data?.bookings ?? []) {
      out.push({
        key: `b-${b.id}`,
        label: `${fmt(S.aboutBooking, { code: b.booking_code })}${b.poojas ? ` · ${localized(b.poojas, 'name', locale)}` : ''}`,
        topic: { kind: 'booking', id: b.id },
      });
    }
    for (const o of topics.data?.orders ?? []) out.push({ key: `o-${o.id}`, label: fmt(S.aboutOrder, { code: o.order_code }), topic: { kind: 'order', id: o.id } });
    // a booking / order passed in that isn't among the recent ones
    if (topic.kind !== 'none' && !out.some((c) => c.topic.kind === topic.kind && 'id' in c.topic && c.topic.id === topic.id)) {
      out.push({ key: 'param', label: fmt(topic.kind === 'booking' ? S.aboutBooking : S.aboutOrder, { code: params.code ?? '…' }), topic });
    }
    return out;
  }, [topics.data, S, fmt, locale, topic, params.code]);

  const selected = (c: Topic) => c.kind === topic.kind && (c.kind === 'none' || (topic.kind !== 'none' && c.id === topic.id));

  const submit = async () => {
    const e: typeof errors = {};
    if (subject.trim().length < 3) e.subject = S.errSubject;
    if (!body.trim()) e.body = S.errMessage;
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      haptic.warning();
      return;
    }
    setSending(true);
    try {
      const th = await startSupportThread({
        subject: subject.trim().slice(0, 120),
        body: body.trim().slice(0, 2000),
        bookingId: topic.kind === 'booking' ? topic.id : null,
        orderId: topic.kind === 'order' ? topic.id : null,
      });
      haptic.success();
      router.replace({ pathname: '/support/[id]', params: { id: th.id } });
    } catch (err) {
      haptic.error();
      setFormError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      header={<AppHeader title={S.newConversation} fallback="/support" />}
      footer={
        <View>
          {formError ? (
            <Banner tone="error">
              <BannerText tone="error">{formError}</BannerText>
            </Banner>
          ) : null}
          <Button title={S.start} icon={Send} loading={sending} onPress={() => void submit()} />
        </View>
      }>
      <Caption className="mb-4 text-[13px]">{S.subtitle}</Caption>
      <Field label={S.subject} value={subject} onChangeText={setSubject} placeholder={S.subjectPlaceholder} maxLength={120} error={errors.subject} />
      <Field label={S.message} value={body} onChangeText={setBody} placeholder={S.messagePlaceholder} multiline maxLength={2000} error={errors.body} />
      <Overline className="mb-2">{S.about}</Overline>
      {topics.loading ? (
        <InlineLoader />
      ) : (
        <View className="flex-row flex-wrap">
          {chips.map((c) => (
            <Chip key={c.key} label={c.label} selected={selected(c.topic)} onPress={() => setTopic(c.topic)} />
          ))}
        </View>
      )}
    </Screen>
  );
}
