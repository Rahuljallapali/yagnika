import {
  ashtakoota,
  computeJathakam,
  formatTimeIST,
  GUNA_TOTAL,
  gunaText,
  KOOTA_INFO,
  kootaValues,
  localizeJathakam,
  matchingReportHtml,
  NADI_NAMES,
  todayIST,
  type MatchResult,
  type MatchVerdict,
  type ReportPerson,
} from '@yagnika/shared';
import { router } from 'expo-router';
import { AlertTriangle, FileDown, HeartHandshake, Info } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BirthInputs, emptyBirthDraft, parseBirth, type BirthDraft } from '@/components/bhakti/BirthInputs';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { shareReceiptPdf } from '@/lib/receipt';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface Result {
  bride: ReportPerson;
  groom: ReportPerson;
  match: MatchResult;
}

const VERDICT_COLOR: Record<MatchVerdict, string> = { excellent: colors.success, good: colors.saffron, average: colors.goldDeep, low: colors.vermilion };

/** Ashtakoota (36 guna) marriage matching from the bride's and groom's birth details. */
export default function MatchingScreen() {
  const { t, locale } = useI18n();
  const M = t.matching;
  const J = t.jathakam;
  const today = useMemo(() => todayIST(), []);
  const [who, setWho] = useState<'bride' | 'groom'>('bride');
  const [bride, setBride] = useState<BirthDraft>(emptyBirthDraft);
  const [groom, setGroom] = useState<BirthDraft>(emptyBirthDraft);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  function person(d: BirthDraft, invalid: string): ReportPerson | string {
    const b = parseBirth(d, locale, today);
    if (b === 'invalid') return invalid;
    if (b === 'future') return J.future;
    const j = computeJathakam(b.date, b.time, b.lat, b.lng);
    return { name: b.name, date: formatDateL(new Date(`${b.date}T12:00:00+05:30`), locale), time: formatTimeIST(j.birth), place: b.place, j };
  }

  function calculate() {
    setError(null);
    const b = person(bride, M.invalidBride);
    if (typeof b === 'string') {
      setWho('bride');
      return setError(b);
    }
    const g = person(groom, M.invalidGroom);
    if (typeof g === 'string') {
      setWho('groom');
      return setError(g);
    }
    haptic.success();
    setResult({ bride: b, groom: g, match: ashtakoota(b.j, g.j) });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 150);
  }

  async function downloadPdf() {
    if (!result) return;
    setPdfBusy(true);
    try {
      await shareReceiptPdf(matchingReportHtml(result.bride, result.groom, result.match, locale, M, J, formatDateL(new Date(), locale)), M.pdfTitle);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <Screen scrollRef={scroll} header={<AppHeader title={M.eyebrow} subtitle={M.title} fallback="/bhakti" />}>
      <Caption className="mb-3">{M.subtitle}</Caption>
      <Card>
        <View className="mb-4 flex-row gap-2">
          {(['bride', 'groom'] as const).map((w) => (
            <View key={w} className="flex-1">
              <Button title={w === 'bride' ? M.bride : M.groom} variant={who === w ? 'primary' : 'outline'} size="sm" onPress={() => setWho(w)} />
            </View>
          ))}
        </View>
        {who === 'bride' ? <BirthInputs key="bride" value={bride} onChange={setBride} /> : <BirthInputs key="groom" value={groom} onChange={setGroom} />}
        {error ? (
          <View className="mt-3">
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          </View>
        ) : null}
        <View className="mt-4 gap-2">
          {who === 'bride' ? <Button title={`${M.groom} →`} variant="outline" onPress={() => setWho('groom')} /> : null}
          <Button title={M.calculate} icon={HeartHandshake} onPress={calculate} />
        </View>
      </Card>

      {result ? <MatchView result={result} pdfBusy={pdfBusy} onPdf={() => void downloadPdf()} /> : <Caption className="mt-4 text-center">{M.disclaimer}</Caption>}
    </Screen>
  );

}

function MatchView({ result: r, pdfBusy: busy, onPdf }: { result: Result; pdfBusy: boolean; onPdf: () => void }) {
  const { t, fmt, locale } = useI18n();
  const M = t.matching;
  const m = r.match;
  const values = kootaValues(m, r.bride.j, r.groom.j, locale);
  const lb = localizeJathakam(r.bride.j, locale);
  const lg = localizeJathakam(r.groom.j, locale);
  const color = VERDICT_COLOR[m.verdict];
  const C = 2 * Math.PI * 52;
  return (
    <View className="mt-5">
      <TempleArchCard>
        <Text className="text-center font-heading text-lg text-vermilion" accessibilityRole="header">
          {M.result}
        </Text>
        <View className="mt-3 items-center" accessible accessibilityLabel={`${fmt(M.score, { n: gunaText(m.total) })}. ${M.verdict[m.verdict]}`}>
          <View style={{ width: 132, height: 132 }}>
            <Svg width={132} height={132} viewBox="0 0 120 120">
              <Circle cx={60} cy={60} r={52} fill="none" stroke={colors.sand} strokeWidth={10} />
              <Circle cx={60} cy={60} r={52} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${C * (m.total / GUNA_TOTAL)} ${C}`} rotation={-90} origin="60, 60" />
            </Svg>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <Text className="font-heading text-[32px] text-sandalwood">{gunaText(m.total)}</Text>
              <Caption>/ {GUNA_TOTAL}</Caption>
            </View>
          </View>
          <Text className="mt-2 font-heading text-xl" style={{ color }}>
            {M.verdict[m.verdict]}
          </Text>
          <Caption className="mt-1 text-center">{M.verdictText[m.verdict]}</Caption>
          <Caption className="mt-2 text-center">
            {r.bride.name || M.bride} · {lb.nakshatra}, {lb.rashi}
            {'\n'}
            {r.groom.name || M.groom} · {lg.nakshatra}, {lg.rashi}
          </Caption>
        </View>

        <View className="mt-4 overflow-hidden rounded-xl border border-line bg-white">
          {m.kootas.map((k, i) => (
            <View key={k.id} className={i > 0 ? 'border-t border-line/70 px-3 py-2.5' : 'px-3 py-2.5'}>
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-2">
                  <Text className="font-body-bold text-[14px] text-sandalwood">{KOOTA_INFO[locale][k.id].name}</Text>
                  <Caption>{KOOTA_INFO[locale][k.id].area}</Caption>
                </View>
                <Text className="font-body-bold text-[15px]" style={{ color: k.score === 0 ? colors.danger : colors.sandalwood }}>
                  {gunaText(k.score)} / {k.max}
                </Text>
              </View>
              {k.id !== 'varna' ? (
                <Caption className="mt-0.5">
                  {M.bride}: {values[k.id][0]} · {M.groom}: {values[k.id][1]}
                </Caption>
              ) : null}
              <View className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand">
                <View style={{ width: `${(k.score / k.max) * 100}%`, height: '100%', borderRadius: 999, backgroundColor: k.score === 0 ? colors.danger : colors.gold }} />
              </View>
            </View>
          ))}
          <View className="flex-row justify-between border-t-2 border-gold px-3 py-2.5">
            <Text className="font-body-bold text-[15px] text-sandalwood">{M.total}</Text>
            <Text className="font-body-bold text-[15px] text-sandalwood">
              {gunaText(m.total)} / {GUNA_TOTAL}
            </Text>
          </View>
        </View>

        <View className="mt-3 gap-2">
          {m.nadiDosha ? (
            <Banner tone={m.nadiCancel ? 'info' : 'warn'}>
              <BannerText tone={m.nadiCancel ? 'info' : 'warn'}>
                {fmt(M.nadiDosha, { nadi: NADI_NAMES[locale][m.bride.nadi] })}
                {m.nadiCancel ? ` ${M.cancel[m.nadiCancel]}` : ''}
              </BannerText>
            </Banner>
          ) : null}
          {m.bhakootDosha ? (
            <Banner tone={m.bhakootCancel ? 'info' : 'warn'}>
              <BannerText tone={m.bhakootCancel ? 'info' : 'warn'}>
                {fmt(M.bhakootDosha, { pair: m.bhakootPair ?? '' })}
                {m.bhakootCancel ? ` ${M.cancel[m.bhakootCancel]}` : ''}
              </BannerText>
            </Banner>
          ) : null}
          <View className="flex-row items-start gap-1.5">
            <AlertTriangle size={14} color={colors.goldDeep} style={{ marginTop: 2 }} />
            <Caption className="flex-1">{M.kujaNote}</Caption>
          </View>
          <View className="flex-row items-start gap-1.5">
            <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
            <Caption className="flex-1">{M.disclaimer}</Caption>
          </View>
        </View>

        <Overline className="mt-4 mb-1">{M.born}</Overline>
        <Caption>
          {M.bride}: {r.bride.date}, {r.bride.time} · {r.bride.place}
        </Caption>
        <Caption>
          {M.groom}: {r.groom.date}, {r.groom.time} · {r.groom.place}
        </Caption>

        <View className="mt-4 gap-2">
          <Button title={M.downloadPdf} icon={FileDown} loading={busy} onPress={onPdf} />
          <Button title={M.bookPandit} variant="outline" size="sm" onPress={() => router.push('/poojas')} />
        </View>
      </TempleArchCard>
    </View>
  );
}
