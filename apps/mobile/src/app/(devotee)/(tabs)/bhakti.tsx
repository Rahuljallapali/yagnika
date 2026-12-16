import { useLocalSearchParams } from 'expo-router';
import { CalendarCheck, HeartHandshake, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { CalendarSection } from '@/components/bhakti/CalendarSection';
import { JathakamSection } from '@/components/bhakti/JathakamSection';
import { JapaLink, StotraSection } from '@/components/bhakti/StotraSection';
import { ToolLink } from '@/components/bhakti/ToolLink';
import { Segmented } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { useI18n } from '@/providers/I18nProvider';

type Section = 'panchangam' | 'stotras' | 'jathakam';
const isSection = (v: unknown): v is Section => v === 'panchangam' || v === 'stotras' || v === 'jathakam';

/** Bhakti tab: Telugu calendar & Panchangam, stotra library, and a basic Jathakam. */
export default function BhaktiTab() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ section?: string; view?: string }>();
  const [section, setSection] = useState<Section>(isSection(params.section) ? params.section : 'panchangam');

  // a link such as /bhakti?section=stotras switches the section (adjusting state during render, no effect)
  const [lastParam, setLastParam] = useState(params.section);
  if (params.section !== lastParam) {
    setLastParam(params.section);
    if (isSection(params.section)) setSection(params.section);
  }

  return (
    <Screen inTabs header={<AppHeader title={t.bhaktiApp.title} subtitle={t.bhaktiApp.subtitle} back={false} logo />}>
      <View className="mb-4">
        <Segmented
          options={[
            { value: 'panchangam', label: t.bhaktiApp.panchangam },
            { value: 'stotras', label: t.bhaktiApp.stotras },
            { value: 'jathakam', label: t.bhaktiApp.jathakam },
          ]}
          value={section}
          onChange={setSection}
        />
      </View>
      {section === 'panchangam' ? (
        <>
          <ToolLink href="/muhurat" icon={CalendarCheck} title={t.muhuratFinder.openLink} text={t.muhuratFinder.subtitle} />
          <ToolLink href="/matching" icon={HeartHandshake} title={t.matching.openLink} text={t.matching.subtitle} />
          <ToolLink href="/family" icon={Users} title={t.family.openLink} text={t.family.openText} />
          <CalendarSection key={params.view ?? 'month'} initialMode={params.view === 'year' ? 'year' : 'month'} />
        </>
      ) : section === 'stotras' ? (
        <>
          <JapaLink />
          <StotraSection />
        </>
      ) : <JathakamSection />}
    </Screen>
  );
}
