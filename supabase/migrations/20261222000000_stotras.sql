-- =====================================================================================
-- Stotras library: slokas, Veda mantras, stotrams, kathas, ashtottarams, sahasranamams and
-- moola mantras. Texts are entered by the Admin (or a Pandit working with the Admin) in Telugu
-- script, Devanagari and Roman transliteration. Only published texts are visible to the public.
-- `reviewed` records that a Pandit has proof-read the text; the apps show this as "verified".
-- =====================================================================================

create table public.stotras (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]+$'),
  category     text not null check (category in ('SLOKA', 'VEDA_MANTRA', 'STOTRAM', 'KATHA', 'ASHTOTTARAM', 'SAHASRANAMAM', 'MOOLA_MANTRA')),
  deity        text check (deity is null or char_length(deity) <= 60),
  title        text not null check (char_length(title) between 2 and 160),
  -- { "te": "...", "hi": "..." } — localized titles (English is `title`)
  titles       jsonb not null default '{}'::jsonb,
  text_te      text check (text_te is null or char_length(text_te) <= 200000),
  text_sa      text check (text_sa is null or char_length(text_sa) <= 200000),
  text_en      text check (text_en is null or char_length(text_en) <= 200000),
  -- { "en": "...", "te": "...", "hi": "..." } — meaning / introduction
  meaning      jsonb not null default '{}'::jsonb,
  sort_order   integer not null default 0,
  is_published boolean not null default false,
  reviewed     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint stotras_has_text check (coalesce(text_te, text_sa, text_en) is not null)
);

create index stotras_category_idx on public.stotras (category, sort_order, title);
create trigger stotras_touch before update on public.stotras for each row execute function public.touch_updated_at();

alter table public.stotras enable row level security;

create policy stotras_read_anon on public.stotras for select to anon using (is_published);
create policy stotras_read on public.stotras for select to authenticated using (is_published or public.is_admin());
create policy stotras_admin on public.stotras for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.stotras to anon, authenticated;
grant insert, update, delete on public.stotras to authenticated;
grant all on public.stotras to service_role;

-- -------------------------------------------------------------------------------------
-- Starter texts: short, widely recited verses. Left UNPUBLISHED and NOT reviewed — a Pandit
-- should proof-read each one in Admin → Stotras before publishing it.
-- -------------------------------------------------------------------------------------
insert into public.stotras (slug, category, deity, title, titles, text_te, text_sa, text_en, meaning, sort_order) values
(
  'shuklambaradharam', 'SLOKA', 'Ganesha', 'Shuklambaradharam (Ganesha dhyana sloka)',
  '{"te": "శుక్లాంబరధరం (గణపతి ధ్యాన శ్లోకం)", "hi": "शुक्लाम्बरधरं (गणेश ध्यान श्लोक)"}',
  E'శుక్లాంబరధరం విష్ణుం శశివర్ణం చతుర్భుజమ్ ।\nప్రసన్నవదనం ధ్యాయేత్ సర్వవిఘ్నోపశాంతయే ॥',
  E'शुक्लाम्बरधरं विष्णुं शशिवर्णं चतुर्भुजम् ।\nप्रसन्नवदनं ध्यायेत् सर्वविघ्नोपशान्तये ॥',
  E'shuklāmbaradharaṁ viṣṇuṁ śaśivarṇaṁ caturbhujam |\nprasannavadanaṁ dhyāyet sarvavighnopaśāntaye ||',
  '{"en": "Recited before any undertaking: one meditates on the all-pervading Lord, clad in white, moon-hued, four-armed and of serene face, so that all obstacles are removed."}',
  10
),
(
  'vakratunda-mahakaya', 'SLOKA', 'Ganesha', 'Vakratunda Mahakaya',
  '{"te": "వక్రతుండ మహాకాయ", "hi": "वक्रतुण्ड महाकाय"}',
  E'వక్రతుండ మహాకాయ సూర్యకోటి సమప్రభ ।\nనిర్విఘ్నం కురు మే దేవ సర్వకార్యేషు సర్వదా ॥',
  E'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥',
  E'vakratuṇḍa mahākāya sūryakoṭi samaprabha |\nnirvighnaṁ kuru me deva sarvakāryeṣu sarvadā ||',
  '{"en": "O Lord with the curved trunk and mighty form, radiant as a million suns — make all my undertakings free of obstacles, always."}',
  20
),
(
  'guru-brahma', 'SLOKA', 'Guru', 'Gurur Brahma (Guru sloka)',
  '{"te": "గురుర్బ్రహ్మా (గురు శ్లోకం)", "hi": "गुरुर्ब्रह्मा (गुरु श्लोक)"}',
  E'గురుర్బ్రహ్మా గురుర్విష్ణుః గురుర్దేవో మహేశ్వరః ।\nగురుః సాక్షాత్ పరబ్రహ్మ తస్మై శ్రీగురవే నమః ॥',
  E'गुरुर्ब्रह्मा गुरुर्विष्णुः गुरुर्देवो महेश्वरः ।\nगुरुः साक्षात् परब्रह्म तस्मै श्रीगुरवे नमः ॥',
  E'gururbrahmā gururviṣṇuḥ gururdevo maheśvaraḥ |\nguruḥ sākṣāt parabrahma tasmai śrīgurave namaḥ ||',
  '{"en": "The Guru is Brahma, the Guru is Vishnu, the Guru is Maheshvara; the Guru is verily the Supreme Brahman — salutations to that revered Guru."}',
  30
),
(
  'saraswati-namastubhyam', 'SLOKA', 'Saraswati', 'Saraswati Namastubhyam',
  '{"te": "సరస్వతి నమస్తుభ్యం", "hi": "सरस्वति नमस्तुभ्यं"}',
  E'సరస్వతి నమస్తుభ్యం వరదే కామరూపిణి ।\nవిద్యారంభం కరిష్యామి సిద్ధిర్భవతు మే సదా ॥',
  E'सरस्वति नमस्तुभ्यं वरदे कामरूपिणि ।\nविद्यारम्भं करिष्यामि सिद्धिर्भवतु मे सदा ॥',
  E'sarasvati namastubhyaṁ varade kāmarūpiṇi |\nvidyārambhaṁ kariṣyāmi siddhirbhavatu me sadā ||',
  '{"en": "Salutations to you, Goddess Saraswati, giver of boons who takes any form at will. I begin my studies — may I always succeed."}',
  40
),
(
  'gayatri-mantra', 'VEDA_MANTRA', 'Surya', 'Gayatri Mantra',
  '{"te": "గాయత్రీ మంత్రం", "hi": "गायत्री मन्त्र"}',
  E'ఓం భూర్భువః స్వః ।\nతత్సవితుర్వరేణ్యం\nభర్గో దేవస్య ధీమహి ।\nధియో యో నః ప్రచోదయాత్ ॥',
  E'ॐ भूर्भुवः स्वः ।\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि ।\nधियो यो नः प्रचोदयात् ॥',
  E'oṁ bhūrbhuvaḥ svaḥ |\ntatsaviturvareṇyaṁ\nbhargo devasya dhīmahi |\ndhiyo yo naḥ pracodayāt ||',
  '{"en": "Rig Veda 3.62.10. We meditate on the adorable radiance of the divine Savitr; may it inspire our intellect."}',
  10
),
(
  'maha-mrityunjaya', 'VEDA_MANTRA', 'Shiva', 'Maha Mrityunjaya Mantra',
  '{"te": "మహా మృత్యుంజయ మంత్రం", "hi": "महामृत्युंजय मन्त्र"}',
  E'ఓం త్ర్యంబకం యజామహే సుగంధిం పుష్టివర్ధనమ్ ।\nఉర్వారుకమివ బంధనాన్ మృత్యోర్ముక్షీయ మాఽమృతాత్ ॥',
  E'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् ।\nउर्वारुकमिव बन्धनान् मृत्योर्मुक्षीय माऽमृतात् ॥',
  E'oṁ tryambakaṁ yajāmahe sugandhiṁ puṣṭivardhanam |\nurvārukamiva bandhanān mṛtyormukṣīya mā''mṛtāt ||',
  '{"en": "Rig Veda 7.59.12. We worship the three-eyed Lord, fragrant, who nourishes all. As the ripe cucumber is freed from its stalk, may he free us from death — not from immortality."}',
  20
),
(
  'saha-navavatu', 'VEDA_MANTRA', null, 'Saha Navavatu (Shanti mantra)',
  '{"te": "సహ నావవతు (శాంతి మంత్రం)", "hi": "सह नाववतु (शान्ति मन्त्र)"}',
  E'ఓం సహ నావవతు । సహ నౌ భునక్తు ।\nసహ వీర్యం కరవావహై ।\nతేజస్వి నావధీతమస్తు మా విద్విషావహై ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ सह नाववतु । सह नौ भुनक्तु ।\nसह वीर्यं करवावहै ।\nतेजस्वि नावधीतमस्तु मा विद्विषावहै ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ saha nāvavatu | saha nau bhunaktu |\nsaha vīryaṁ karavāvahai |\ntejasvi nāvadhītamastu mā vidviṣāvahai ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en": "From the Taittiriya Upanishad. May the Lord protect us both, teacher and student; may he nourish us both; may we work together with vigour; may our study be brilliant; may we never hate each other. Om, peace, peace, peace."}',
  30
),
(
  'om-namah-shivaya', 'MOOLA_MANTRA', 'Shiva', 'Om Namah Shivaya (Panchakshari)',
  '{"te": "ఓం నమః శివాయ (పంచాక్షరి)", "hi": "ॐ नमः शिवाय (पञ्चाक्षरी)"}',
  'ఓం నమః శివాయ', 'ॐ नमः शिवाय', 'oṁ namaḥ śivāya',
  '{"en": "The five-syllable mantra of Lord Shiva: salutations to Shiva."}',
  10
),
(
  'om-namo-narayanaya', 'MOOLA_MANTRA', 'Vishnu', 'Om Namo Narayanaya (Ashtakshari)',
  '{"te": "ఓం నమో నారాయణాయ (అష్టాక్షరి)", "hi": "ॐ नमो नारायणाय (अष्टाक्षरी)"}',
  'ఓం నమో నారాయణాయ', 'ॐ नमो नारायणाय', 'oṁ namo nārāyaṇāya',
  '{"en": "The eight-syllable mantra of Lord Narayana (Vishnu): salutations to Narayana."}',
  20
),
(
  'om-gam-ganapataye', 'MOOLA_MANTRA', 'Ganesha', 'Om Gam Ganapataye Namah',
  '{"te": "ఓం గం గణపతయే నమః", "hi": "ॐ गं गणपतये नमः"}',
  'ఓం గం గణపతయే నమః', 'ॐ गं गणपतये नमः', 'oṁ gaṁ gaṇapataye namaḥ',
  '{"en": "The moola mantra of Lord Ganapati with his bija syllable gaṁ."}',
  30
)
on conflict (slug) do nothing;
