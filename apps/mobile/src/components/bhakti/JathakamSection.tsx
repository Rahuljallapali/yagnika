import { computeJathakam, formatTimeIST, jathakamReportHtml, localizeJathakam, todayIST, type Jathakam } from '@yagnika/shared';
import { router } from 'expo-router';
import { FileDown, HeartHandshake, Info, Sparkles } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { BirthInputs, emptyBirthDraft, parseBirth, type BirthDraft } from '@/components/bhakti/BirthInputs';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { shareReceiptPdf } from '@/lib/receipt';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface Result {
  name: string;
  date: string;
  place: string;
  j: Jathakam;
}

/** Basic Jathakam from birth date, time (IST) and place. */
export function JathakamSection() {
  const { t, fmt, locale } = useI18n();
  const j = t.jathakam;
  const today = useMemo(() => todayIST(), []);
  const [draft, setDraft] = useState<BirthDraft>(emptyBirthDraft);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  function calculate() {
    setError(null);
    const b = parseBirth(draft, locale, today);
    if (b === 'invalid') return setError(j.invalid);
    if (b === 'future') return setError(j.future);
    haptic.success();
    setResult({ name: b.name, date: b.date, place: b.place, j: computeJathakam(b.date, b.time, b.lat, b.lng) });
  }

  async function downloadPdf() {
    if (!result) return;
    setPdfBusy(true);
    try {
      const person = { name: result.name, date: formatDateL(new Date(`${result.date}T12:00:00+05:30`), locale), time: formatTimeIST(result.j.birth), place: result.place, j: result.j };
      await shareReceiptPdf(jathakamReportHtml(person, locale, j, formatDateL(new Date(), locale)), result.name ? fmt(j.resultFor, { name: result.name }) : j.result);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  }

  const l = result ? localizeJathakam(result.j, locale) : null;
  const nearEdge = result ? result.j.lagnaDegree < 1 || result.j.lagnaDegree > 29 : false;

  return (
    <View>
      <Card>
        <BirthInputs value={draft} onChange={setDraft} />
        {error ? (
          <View className="mt-3">
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          </View>
        ) : null}
        <View className="mt-4">
          <Button title={j.calculate} icon={Sparkles} onPress={calculate} />
        </View>
        <View className="mt-2">
          <Button title={t.matching.openLink} icon={HeartHandshake} variant="ghost" size="sm" onPress={() => router.push('/matching')} />
        </View>
      </Card>

      {result && l ? (
        <View className="mt-5">
          <TempleArchCard>
            <Text className="text-center font-heading text-lg text-vermilion" accessibilityRole="header">
              {result.name ? fmt(j.resultFor, { name: result.name }) : j.result}
            </Text>
            <Caption className="mb-3 text-center">
              {fmt(j.born, { date: formatDateL(new Date(`${result.date}T12:00:00+05:30`), locale), time: formatTimeIST(result.j.birth), place: result.place })}
            </Caption>
            <View className="flex-row flex-wrap">
              <Fact label={j.nakshatra} value={l.nakshatra} sub={fmt(j.pada, { n: result.j.pada })} wide />
              <Fact label={j.rashi} value={l.rashi} />
              <Fact label={j.lagna} value={l.lagna} />
              <Fact label={j.sunRashi} value={l.sunRashi} />
              <Fact label={j.tithi} value={l.tithi} />
              <Fact label={j.vara} value={l.vara} />
              <Fact label={j.yoga} value={l.yoga} />
              <Fact label={j.karana} value={l.karana} />
            </View>
            <View className="mt-1 items-center rounded-xl bg-parchment p-3">
              <Overline className="mb-2 text-center">{j.namaAksharalu}</Overline>
              <View className="flex-row flex-wrap justify-center gap-2">
                {l.namaAksharalu.map((a, i) => {
                  const active = i === result.j.pada - 1;
                  return (
                    <View key={i} className="rounded-full border px-3 py-1" style={{ borderColor: active ? colors.saffron : colors.line, backgroundColor: active ? colors.saffron : colors.white }}>
                      <Text className="font-body-bold text-[16px]" style={{ color: active ? colors.white : colors.sandalwood }}>
                        {a}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <Caption className="mt-2 text-center">
                {fmt(j.padaAkshara, { n: result.j.pada })}: {l.padaAkshara}
              </Caption>
            </View>
            {nearEdge ? (
              <View className="mt-3">
                <Banner tone="warn">
                  <BannerText tone="warn">{j.lagnaNearEdge}</BannerText>
                </Banner>
              </View>
            ) : null}
            <View className="mt-3 flex-row items-start gap-1.5">
              <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
              <Caption className="flex-1">{j.disclaimer}</Caption>
            </View>
            <View className="mt-3 gap-2">
              <Button title={j.downloadPdf} icon={FileDown} size="sm" loading={pdfBusy} onPress={() => void downloadPdf()} />
              <Button title={j.bookPooja} variant="outline" size="sm" onPress={() => router.push('/poojas')} />
            </View>
          </TempleArchCard>
        </View>
      ) : null}
    </View>
  );
}

function Fact({ label, value, sub, wide }: { label: string; value: string; sub?: string; wide?: boolean }) {
  return (
    <View className={wide ? 'mb-3 w-full' : 'mb-3 w-1/2 pr-2'}>
      <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-gold-deep">{label}</Text>
      <Text className="font-display text-[17px] leading-6 text-sandalwood">
        {value}
        {sub ? <Text className="font-body-semibold text-[13px] text-saffron-dark">{`  · ${sub}`}</Text> : null}
      </Text>
    </View>
  );
}
