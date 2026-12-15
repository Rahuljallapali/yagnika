-- Second batch of starter texts for the Stotras library (53 texts).
-- Traditional public-domain compositions, typed fresh for Yagnika; Telugu and Roman (IAST)
-- versions are transliterated from the Devanagari. Meanings and the katha retellings are original
-- wording. All rows start UNPUBLISHED and UNREVIEWED: a Pandit should proof-read each one in
-- Admin → Stotras & mantras before it is published. Re-running is safe (existing slugs are kept).

insert into public.stotras (slug, category, deity, title, titles, text_te, text_sa, text_en, meaning, sort_order) values
(
  E'karagre-vasate', 'SLOKA', E'Lakshmi', E'Karagre Vasate Lakshmi (morning prayer)',
  '{"te":"కరాగ్రే వసతే లక్ష్మీః","hi":"कराग्रे वसते लक्ष्मीः"}',
  E'కరాగ్రే వసతే లక్ష్మీః కరమధ్యే సరస్వతీ ।\nకరమూలే తు గోవిందః ప్రభాతే కరదర్శనమ్ ॥',
  E'कराग्रे वसते लक्ष्मीः करमध्ये सरस्वती ।\nकरमूले तु गोविन्दः प्रभाते करदर्शनम् ॥',
  E'karāgre vasate lakṣmīḥ karamadhye sarasvatī |\nkaramūle tu govindaḥ prabhāte karadarśanam ||',
  '{"en":"A prayer on waking: Lakshmi dwells at the fingertips, Saraswati in the middle of the palm and Govinda at its base — so begin the day by looking at your palms.","te":"నిద్ర లేవగానే చదివే శ్లోకం: చేతి వేళ్ల కొనల్లో లక్ష్మీదేవి, అరచేతి మధ్యలో సరస్వతీదేవి, మూలంలో గోవిందుడు ఉంటారు — కాబట్టి ఉదయం మొదట అరచేతులను దర్శించాలి."}',
  210
),
(
  E'samudra-vasane', 'SLOKA', E'Bhudevi', E'Samudra Vasane Devi (before stepping on the ground)',
  '{"te":"సముద్రవసనే దేవి","hi":"समुद्रवसने देवि"}',
  E'సముద్రవసనే దేవి పర్వతస్తనమండలే ।\nవిష్ణుపత్ని నమస్తుభ్యం పాదస్పర్శం క్షమస్వ మే ॥',
  E'समुद्रवसने देवि पर्वतस्तनमण्डले ।\nविष्णुपत्नि नमस्तुभ्यं पादस्पर्शं क्षमस्व मे ॥',
  E'samudravasane devi parvatastanamaṇḍale |\nviṣṇupatni namastubhyaṁ pādasparśaṁ kṣamasva me ||',
  '{"en":"Said before setting foot on the ground in the morning: O Goddess Earth, clothed by the oceans, consort of Vishnu — salutations to you; forgive me for touching you with my feet.","te":"ఉదయం నేలపై కాలు పెట్టే ముందు: సముద్రాలనే వస్త్రంగా, పర్వతాలనే ఆభరణాలుగా కలిగిన విష్ణుపత్నీ భూదేవీ, నీకు నమస్కారం — నా పాదస్పర్శను క్షమించు."}',
  220
),
(
  E'shubham-karoti', 'SLOKA', null, E'Shubham Karoti (lighting the lamp)',
  '{"te":"శుభం కరోతి కల్యాణం","hi":"शुभं करोति कल्याणम्"}',
  E'శుభం కరోతి కల్యాణమ్ ఆరోగ్యం ధనసంపదః ।\nశత్రుబుద్ధివినాశాయ దీపజ్యోతిర్నమోఽస్తు తే ॥',
  E'शुभं करोति कल्याणम् आरोग्यं धनसम्पदः ।\nशत्रुबुद्धिविनाशाय दीपज्योतिर्नमोऽस्तु ते ॥',
  E'śubhaṁ karoti kalyāṇam ārogyaṁ dhanasampadaḥ |\nśatrubuddhivināśāya dīpajyotirnamo''stu te ||',
  '{"en":"Said when lighting the lamp: salutations to the flame of the lamp, which brings auspiciousness, well-being, health and wealth, and removes hostile thoughts.","te":"దీపం వెలిగించినప్పుడు: శుభాన్ని, కల్యాణాన్ని, ఆరోగ్యాన్ని, ధనసంపదను ఇచ్చి, శత్రుబుద్ధిని నశింపజేసే దీపజ్యోతికి నమస్కారం."}',
  230
),
(
  E'brahmarpanam', 'SLOKA', null, E'Brahmarpanam (before meals)',
  '{"te":"బ్రహ్మార్పణం","hi":"ब्रह्मार्पणम्"}',
  E'బ్రహ్మార్పణం బ్రహ్మ హవిర్బ్రహ్మాగ్నౌ బ్రహ్మణా హుతమ్ ।\nబ్రహ్మైవ తేన గంతవ్యం బ్రహ్మకర్మసమాధినా ॥\n\nఅహం వైశ్వానరో భూత్వా ప్రాణినాం దేహమాశ్రితః ।\nప్రాణాపానసమాయుక్తః పచామ్యన్నం చతుర్విధమ్ ॥',
  E'ब्रह्मार्पणं ब्रह्म हविर्ब्रह्माग्नौ ब्रह्मणा हुतम् ।\nब्रह्मैव तेन गन्तव्यं ब्रह्मकर्मसमाधिना ॥\n\nअहं वैश्वानरो भूत्वा प्राणिनां देहमाश्रितः ।\nप्राणापानसमायुक्तः पचाम्यन्नं चतुर्विधम् ॥',
  E'brahmārpaṇaṁ brahma havirbrahmāgnau brahmaṇā hutam |\nbrahmaiva tena gantavyaṁ brahmakarmasamādhinā ||\n\nahaṁ vaiśvānaro bhūtvā prāṇināṁ dehamāśritaḥ |\nprāṇāpānasamāyuktaḥ pacāmyannaṁ caturvidham ||',
  '{"en":"Recited before meals (Bhagavad Gita 4.24 and 15.14): the offering, the food, the fire and the one who offers are all Brahman. The Lord, as the digestive fire within all beings, digests the four kinds of food.","te":"భోజనానికి ముందు (భగవద్గీత 4.24, 15.14): అర్పణ, హవిస్సు, అగ్ని, అర్పించేవాడు — అన్నీ బ్రహ్మమే. అన్ని ప్రాణులలో వైశ్వానర అగ్నిగా ఉండి నాలుగు విధాల ఆహారాన్ని జీర్ణం చేసేది భగవంతుడే."}',
  240
),
(
  E'annapurne-sadapurne', 'SLOKA', E'Annapurna', E'Annapurne Sadapurne (before meals)',
  '{"te":"అన్నపూర్ణే సదాపూర్ణే","hi":"अन्नपूर्णे सदापूर्णे"}',
  E'అన్నపూర్ణే సదాపూర్ణే శంకరప్రాణవల్లభే ।\nజ్ఞానవైరాగ్యసిద్ధ్యర్థం భిక్షాం దేహి చ పార్వతి ॥',
  E'अन्नपूर्णे सदापूर्णे शङ्करप्राणवल्लभे ।\nज्ञानवैराग्यसिद्ध्यर्थं भिक्षां देहि च पार्वति ॥',
  E'annapūrṇe sadāpūrṇe śaṅkaraprāṇavallabhe |\njñānavairāgyasiddhyarthaṁ bhikṣāṁ dehi ca pārvati ||',
  '{"en":"Before eating: O Annapurna, ever full, beloved of Shankara — O Parvati, give us alms for the sake of knowledge and detachment.","te":"భోజనానికి ముందు: ఎల్లప్పుడూ పరిపూర్ణురాలవైన అన్నపూర్ణా, శంకరుని ప్రాణప్రియా, పార్వతీ — జ్ఞాన వైరాగ్యాల సిద్ధి కోసం భిక్ష పెట్టు."}',
  250
),
(
  E'agajanana-padmarkam', 'SLOKA', E'Ganesha', E'Agajanana Padmarkam',
  '{"te":"అగజాననపద్మార్కం","hi":"अगजाननपद्मार्कम्"}',
  E'అగజాననపద్మార్కం గజాననమహర్నిశమ్ ।\nఅనేకదం తం భక్తానామ్ ఏకదంతముపాస్మహే ॥',
  E'अगजाननपद्मार्कं गजाननमहर्निशम् ।\nअनेकदं तं भक्तानाम् एकदन्तमुपास्महे ॥',
  E'agajānanapadmārkaṁ gajānanamaharniśam |\nanekadaṁ taṁ bhaktānām ekadantamupāsmahe ||',
  '{"en":"Day and night we worship the single-tusked, elephant-faced Lord — a sun to the lotus-face of Parvati — who grants his devotees many boons.","te":"పార్వతీదేవి ముఖపద్మానికి సూర్యుని వంటివాడు, గజముఖుడు, భక్తులకు ఎన్నో వరాలు ఇచ్చేవాడు అయిన ఏకదంతుణ్ణి రాత్రింబవళ్లు ఉపాసిస్తున్నాము."}',
  260
),
(
  E'shantakaram', 'SLOKA', E'Vishnu', E'Shantakaram Bhujagashayanam (Vishnu dhyana)',
  '{"te":"శాంతాకారం భుజగశయనం","hi":"शान्ताकारं भुजगशयनम्"}',
  E'శాంతాకారం భుజగశయనం పద్మనాభం సురేశం\nవిశ్వాధారం గగనసదృశం మేఘవర్ణం శుభాంగమ్ ।\nలక్ష్మీకాంతం కమలనయనం యోగిభిర్ధ్యానగమ్యం\nవందే విష్ణుం భవభయహరం సర్వలోకైకనాథమ్ ॥',
  E'शान्ताकारं भुजगशयनं पद्मनाभं सुरेशं\nविश्वाधारं गगनसदृशं मेघवर्णं शुभाङ्गम् ।\nलक्ष्मीकान्तं कमलनयनं योगिभिर्ध्यानगम्यं\nवन्दे विष्णुं भवभयहरं सर्वलोकैकनाथम् ॥',
  E'śāntākāraṁ bhujagaśayanaṁ padmanābhaṁ sureśaṁ\nviśvādhāraṁ gaganasadṛśaṁ meghavarṇaṁ śubhāṅgam |\nlakṣmīkāntaṁ kamalanayanaṁ yogibhirdhyānagamyaṁ\nvande viṣṇuṁ bhavabhayaharaṁ sarvalokaikanātham ||',
  '{"en":"Meditation on Lord Vishnu: serene, resting on the serpent, lotus-naveled Lord of the gods, support of the universe, vast as the sky, dark as a rain cloud, beloved of Lakshmi, lotus-eyed, reached by yogis in meditation — I bow to Vishnu, the one Lord of all worlds, who removes the fear of worldly existence.","te":"శ్రీ మహావిష్ణువు ధ్యానం: ప్రశాంత రూపుడు, శేషశయనుడు, పద్మనాభుడు, దేవతలకు ప్రభువు, విశ్వానికి ఆధారం, ఆకాశం వంటి వ్యాపకుడు, మేఘవర్ణుడు, లక్ష్మీపతి, కమలనయనుడు, యోగులకు ధ్యానగమ్యుడు — సంసార భయాన్ని పోగొట్టే ఆ విష్ణువుకు నమస్కారం."}',
  270
),
(
  E'karpura-gauram', 'SLOKA', E'Shiva', E'Karpura Gauram',
  '{"te":"కర్పూరగౌరం","hi":"कर्पूरगौरम्"}',
  E'కర్పూరగౌరం కరుణావతారం సంసారసారం భుజగేంద్రహారమ్ ।\nసదా వసంతం హృదయారవిందే భవం భవానీసహితం నమామి ॥',
  E'कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम् ।\nसदा वसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि ॥',
  E'karpūragauraṁ karuṇāvatāraṁ saṁsārasāraṁ bhujagendrahāram |\nsadā vasantaṁ hṛdayāravinde bhavaṁ bhavānīsahitaṁ namāmi ||',
  '{"en":"Camphor-white, compassion incarnate, the essence of existence, wearing the serpent king as a garland, ever dwelling in the lotus of the heart — I bow to Shiva together with Bhavani.","te":"కర్పూరంలా తెల్లనివాడు, కరుణకు అవతారం, సంసారానికి సారం, సర్పరాజును హారంగా ధరించినవాడు, ఎల్లప్పుడూ హృదయకమలంలో నివసించే భవుడిని భవానీసహితంగా నమస్కరిస్తున్నాను."}',
  280
),
(
  E'ya-kundendu', 'SLOKA', E'Saraswati', E'Ya Kundendu Tushara Hara Dhavala',
  '{"te":"యా కుందేందుతుషారహారధవలా","hi":"या कुन्देन्दुतुषारहारधवला"}',
  E'యా కుందేందుతుషారహారధవలా యా శుభ్రవస్త్రావృతా\nయా వీణావరదండమండితకరా యా శ్వేతపద్మాసనా ।\nయా బ్రహ్మాచ్యుతశంకరప్రభృతిభిర్దేవైః సదా వందితా\nసా మాం పాతు సరస్వతీ భగవతీ నిఃశేషజాడ్యాపహా ॥',
  E'या कुन्देन्दुतुषारहारधवला या शुभ्रवस्त्रावृता\nया वीणावरदण्डमण्डितकरा या श्वेतपद्मासना ।\nया ब्रह्माच्युतशङ्करप्रभृतिभिर्देवैः सदा वन्दिता\nसा मां पातु सरस्वती भगवती निःशेषजाड्यापहा ॥',
  E'yā kundendutuṣārahāradhavalā yā śubhravastrāvṛtā\nyā vīṇāvaradaṇḍamaṇḍitakarā yā śvetapadmāsanā |\nyā brahmācyutaśaṅkaraprabhṛtibhirdevaiḥ sadā vanditā\nsā māṁ pātu sarasvatī bhagavatī niḥśeṣajāḍyāpahā ||',
  '{"en":"May Goddess Saraswati protect me — she who is white as jasmine, the moon and frost, clad in white, holding the veena, seated on a white lotus, ever worshipped by Brahma, Vishnu and Shiva, and who removes all dullness of mind.","te":"మల్లె, చంద్రుడు, మంచు వలె తెల్లని కాంతి గలది, తెల్లని వస్త్రాలు ధరించినది, వీణ చేతబట్టినది, తెల్ల తామరపై కూర్చున్నది, బ్రహ్మ విష్ణు శివాది దేవతలచే ఎల్లప్పుడూ పూజింపబడేది, బుద్ధిమాంద్యాన్ని పూర్తిగా పోగొట్టే సరస్వతీదేవి నన్ను కాపాడుగాక."}',
  290
),
(
  E'sarva-mangala-mangalye', 'SLOKA', E'Durga', E'Sarva Mangala Mangalye',
  '{"te":"సర్వమంగళమాంగల్యే","hi":"सर्वमङ्गलमाङ्गल्ये"}',
  E'సర్వమంగళమాంగల్యే శివే సర్వార్థసాధికే ।\nశరణ్యే త్ర్యంబకే గౌరి నారాయణి నమోఽస్తు తే ॥',
  E'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके ।\nशरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते ॥',
  E'sarvamaṅgalamāṅgalye śive sarvārthasādhike |\nśaraṇye tryambake gauri nārāyaṇi namo''stu te ||',
  '{"en":"Salutations to you, Narayani — the auspiciousness of all that is auspicious, the gracious one who fulfils every aim, the refuge, the three-eyed Gauri.","te":"సర్వ మంగళాలకు మంగళమైనదానా, శివే, అన్ని పురుషార్థాలను సాధించిపెట్టేదానా, శరణు నిచ్చేదానా, త్రినేత్రీ గౌరీ, నారాయణీ — నీకు నమస్కారం."}',
  300
),
(
  E'manojavam', 'SLOKA', E'Hanuman', E'Manojavam Maruta Tulya Vegam',
  '{"te":"మనోజవం మారుతతుల్యవేగం","hi":"मनोजवं मारुततुल्यवेगम्"}',
  E'మనోజవం మారుతతుల్యవేగం జితేంద్రియం బుద్ధిమతాం వరిష్ఠమ్ ।\nవాతాత్మజం వానరయూథముఖ్యం శ్రీరామదూతం శరణం ప్రపద్యే ॥',
  E'मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम् ।\nवातात्मजं वानरयूथमुख्यं श्रीरामदूतं शरणं प्रपद्ये ॥',
  E'manojavaṁ mārutatulyavegaṁ jitendriyaṁ buddhimatāṁ variṣṭham |\nvātātmajaṁ vānarayūthamukhyaṁ śrīrāmadūtaṁ śaraṇaṁ prapadye ||',
  '{"en":"I take refuge in Hanuman, the messenger of Sri Rama — swift as the mind and the wind, master of the senses, foremost among the wise, son of the Wind god and chief of the vanara army.","te":"మనోవేగం గలవాడు, వాయువేగం గలవాడు, ఇంద్రియాలను జయించినవాడు, బుద్ధిమంతులలో శ్రేష్ఠుడు, వాయుపుత్రుడు, వానరసేనకు ముఖ్యుడు అయిన శ్రీరామదూత హనుమంతుణ్ణి శరణు వేడుతున్నాను."}',
  310
),
(
  E'ramaya-ramabhadraya', 'SLOKA', E'Rama', E'Ramaya Ramabhadraya',
  '{"te":"రామాయ రామభద్రాయ","hi":"रामाय रामभद्राय"}',
  E'రామాయ రామభద్రాయ రామచంద్రాయ వేధసే ।\nరఘునాథాయ నాథాయ సీతాయాః పతయే నమః ॥',
  E'रामाय रामभद्राय रामचन्द्राय वेधसे ।\nरघुनाथाय नाथाय सीतायाः पतये नमः ॥',
  E'rāmāya rāmabhadrāya rāmacandrāya vedhase |\nraghunāthāya nāthāya sītāyāḥ pataye namaḥ ||',
  '{"en":"Salutations to Rama, to Ramabhadra, to Ramachandra the creator, to the Lord of the Raghus, the Lord of all, the husband of Sita.","te":"రాముడికి, రామభద్రుడికి, రామచంద్రుడికి, సృష్టికర్తకు, రఘునాథుడికి, సర్వలోక నాథుడికి, సీతాపతికి నమస్కారం."}',
  320
),
(
  E'sri-rama-rama-rameti', 'SLOKA', E'Rama', E'Sri Rama Rama Rameti',
  '{"te":"శ్రీరామ రామ రామేతి","hi":"श्रीराम राम रामेति"}',
  E'శ్రీరామ రామ రామేతి రమే రామే మనోరమే ।\nసహస్రనామ తత్తుల్యం రామనామ వరాననే ॥',
  E'श्रीराम राम रामेति रमे रामे मनोरमे ।\nसहस्रनाम तत्तुल्यं रामनाम वरानने ॥',
  E'śrīrāma rāma rāmeti rame rāme manorame |\nsahasranāma tattulyaṁ rāmanāma varānane ||',
  '{"en":"Lord Shiva tells Parvati: chanting ''Rama, Rama, Rama'' — the name in which the heart delights — is equal to chanting the thousand names of Vishnu.","te":"శివుడు పార్వతీదేవికి చెప్పినది: మనస్సుకు ఆనందం కలిగించే ''రామ రామ రామ'' అనే నామం జపించడం విష్ణు సహస్రనామ పారాయణంతో సమానం."}',
  330
),
(
  E'krishnaya-vasudevaya', 'SLOKA', E'Krishna', E'Krishnaya Vasudevaya',
  '{"te":"కృష్ణాయ వాసుదేవాయ","hi":"कृष्णाय वासुदेवाय"}',
  E'కృష్ణాయ వాసుదేవాయ హరయే పరమాత్మనే ।\nప్రణతక్లేశనాశాయ గోవిందాయ నమో నమః ॥',
  E'कृष्णाय वासुदेवाय हरये परमात्मने ।\nप्रणतक्लेशनाशाय गोविन्दाय नमो नमः ॥',
  E'kṛṣṇāya vāsudevāya haraye paramātmane |\npraṇatakleśanāśāya govindāya namo namaḥ ||',
  '{"en":"Salutations again and again to Krishna, son of Vasudeva, to Hari, the Supreme Self, to Govinda, who destroys the sorrows of those who bow to him.","te":"వాసుదేవుని కుమారుడైన కృష్ణునికి, హరికి, పరమాత్మకు, శరణు వేడినవారి కష్టాలను పోగొట్టే గోవిందునికి మళ్లీ మళ్లీ నమస్కారం."}',
  340
),
(
  E'vasudeva-sutam', 'SLOKA', E'Krishna', E'Vasudeva Sutam Devam',
  '{"te":"వసుదేవసుతం దేవం","hi":"वसुदेवसुतं देवम्"}',
  E'వసుదేవసుతం దేవం కంసచాణూరమర్దనమ్ ।\nదేవకీపరమానందం కృష్ణం వందే జగద్గురుమ్ ॥',
  E'वसुदेवसुतं देवं कंसचाणूरमर्दनम् ।\nदेवकीपरमानन्दं कृष्णं वन्दे जगद्गुरुम् ॥',
  E'vasudevasutaṁ devaṁ kaṁsacāṇūramardanam |\ndevakīparamānandaṁ kṛṣṇaṁ vande jagadgurum ||',
  '{"en":"I bow to Krishna, the teacher of the world — son of Vasudeva, slayer of Kamsa and Chanura, the supreme joy of Devaki.","te":"వసుదేవుని కుమారుడు, కంస చాణూరులను సంహరించినవాడు, దేవకీదేవికి పరమానందం కలిగించినవాడు, జగద్గురువు అయిన శ్రీకృష్ణునికి నమస్కారం."}',
  350
),
(
  E'mookam-karoti', 'SLOKA', E'Krishna', E'Mookam Karoti Vachalam',
  '{"te":"మూకం కరోతి వాచాలం","hi":"मूकं करोति वाचालम्"}',
  E'మూకం కరోతి వాచాలం పంగుం లంఘయతే గిరిమ్ ।\nయత్కృపా తమహం వందే పరమానందమాధవమ్ ॥',
  E'मूकं करोति वाचालं पङ्गुं लङ्घयते गिरिम् ।\nयत्कृपा तमहं वन्दे परमानन्दमाधवम् ॥',
  E'mūkaṁ karoti vācālaṁ paṅguṁ laṅghayate girim |\nyatkṛpā tamahaṁ vande paramānandamādhavam ||',
  '{"en":"I bow to Madhava, the embodiment of supreme bliss, whose grace makes the mute eloquent and the lame cross mountains.","te":"ఎవరి కృప మూగవాణ్ణి మాటకారిని చేస్తుందో, కుంటివాణ్ణి కొండను దాటిస్తుందో, ఆ పరమానంద స్వరూపుడైన మాధవునికి నమస్కరిస్తున్నాను."}',
  360
),
(
  E'shadananam', 'SLOKA', E'Subrahmanya', E'Shadananam Kumkuma Raktavarnam',
  '{"te":"షడాననం కుంకుమరక్తవర్ణం","hi":"षडाननं कुङ्कुमरक्तवर्णम्"}',
  E'షడాననం కుంకుమరక్తవర్ణం మహామతిం దివ్యమయూరవాహనమ్ ।\nరుద్రస్య సూనుం సురలోకనాథం బ్రహ్మణ్యదేవం శరణం ప్రపద్యే ॥',
  E'षडाननं कुङ्कुमरक्तवर्णं महामतिं दिव्यमयूरवाहनम् ।\nरुद्रस्य सूनुं सुरलोकनाथं ब्रह्मण्यदेवं शरणं प्रपद्ये ॥',
  E'ṣaḍānanaṁ kuṅkumaraktavarṇaṁ mahāmatiṁ divyamayūravāhanam |\nrudrasya sūnuṁ suralokanāthaṁ brahmaṇyadevaṁ śaraṇaṁ prapadye ||',
  '{"en":"I take refuge in the six-faced Lord Subrahmanya — red as kumkum, of great wisdom, riding the divine peacock, son of Rudra, lord of the heavens and protector of dharma.","te":"ఆరు ముఖాలు గలవాడు, కుంకుమ వంటి ఎర్రని వర్ణం గలవాడు, మహాజ్ఞాని, దివ్య మయూర వాహనుడు, రుద్రుని కుమారుడు, దేవలోక నాథుడు అయిన సుబ్రహ్మణ్యేశ్వరుని శరణు వేడుతున్నాను."}',
  370
),
(
  E'shriyah-kantaya', 'SLOKA', E'Venkateswara', E'Shriyah Kantaya (Srinivasa mangalam)',
  '{"te":"శ్రియః కాంతాయ","hi":"श्रियः कान्ताय"}',
  E'శ్రియః కాంతాయ కల్యాణనిధయే నిధయేఽర్థినామ్ ।\nశ్రీవేంకటనివాసాయ శ్రీనివాసాయ మంగళమ్ ॥',
  E'श्रियः कान्ताय कल्याणनिधये निधयेऽर्थिनाम् ।\nश्रीवेङ्कटनिवासाय श्रीनिवासाय मङ्गलम् ॥',
  E'śriyaḥ kāntāya kalyāṇanidhaye nidhaye''rthinām |\nśrīveṅkaṭanivāsāya śrīnivāsāya maṅgalam ||',
  '{"en":"May all auspiciousness be to Srinivasa, who dwells on the Venkata hill — the beloved of Lakshmi, the treasure-house of blessings and the treasure of all who seek.","te":"లక్ష్మీదేవికి ప్రియుడు, కల్యాణ గుణాలకు నిధి, అర్థించేవారికి నిధి, వేంకటాచలవాసి అయిన శ్రీనివాసునికి మంగళం."}',
  380
),
(
  E'navagraha-namaskara', 'SLOKA', E'Navagraha', E'Namah Suryaya Chandraya (Navagraha sloka)',
  '{"te":"నమః సూర్యాయ చంద్రాయ","hi":"नमः सूर्याय चन्द्राय"}',
  E'నమః సూర్యాయ చంద్రాయ మంగళాయ బుధాయ చ ।\nగురుశుక్రశనిభ్యశ్చ రాహవే కేతవే నమః ॥',
  E'नमः सूर्याय चन्द्राय मङ्गलाय बुधाय च ।\nगुरुशुक्रशनिभ्यश्च राहवे केतवे नमः ॥',
  E'namaḥ sūryāya candrāya maṅgalāya budhāya ca |\nguruśukraśanibhyaśca rāhave ketave namaḥ ||',
  '{"en":"A short salutation to all nine planets: the Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu and Ketu.","te":"నవగ్రహాలకు నమస్కారం: సూర్యుడు, చంద్రుడు, కుజుడు, బుధుడు, గురువు, శుక్రుడు, శని, రాహువు, కేతువు."}',
  390
),
(
  E'gange-cha-yamune', 'SLOKA', null, E'Gange Cha Yamune Chaiva (invoking holy rivers)',
  '{"te":"గంగే చ యమునే చైవ","hi":"गङ्गे च यमुने चैव"}',
  E'గంగే చ యమునే చైవ గోదావరి సరస్వతి ।\nనర్మదే సింధు కావేరి జలేఽస్మిన్ సన్నిధిం కురు ॥',
  E'गङ्गे च यमुने चैव गोदावरि सरस्वति ।\nनर्मदे सिन्धु कावेरि जलेऽस्मिन् सन्निधिं कुरु ॥',
  E'gaṅge ca yamune caiva godāvari sarasvati |\nnarmade sindhu kāveri jale''smin sannidhiṁ kuru ||',
  '{"en":"Invoking the holy rivers into the water used for bathing or for the puja kalasham: O Ganga, Yamuna, Godavari, Saraswati, Narmada, Sindhu and Kaveri — be present in this water.","te":"స్నానానికి లేదా కలశ పూజకు ఉపయోగించే నీటిలో పుణ్యనదులను ఆవాహన చేసే శ్లోకం: గంగా, యమునా, గోదావరీ, సరస్వతీ, నర్మదా, సింధూ, కావేరీ — ఈ జలంలో సన్నిధానం చేయండి."}',
  400
),
(
  E'tvameva-mata', 'SLOKA', null, E'Tvameva Mata Cha Pita Tvameva',
  '{"te":"త్వమేవ మాతా","hi":"त्वमेव माता"}',
  E'త్వమేవ మాతా చ పితా త్వమేవ\nత్వమేవ బంధుశ్చ సఖా త్వమేవ ।\nత్వమేవ విద్యా ద్రవిణం త్వమేవ\nత్వమేవ సర్వం మమ దేవదేవ ॥',
  E'त्वमेव माता च पिता त्वमेव\nत्वमेव बन्धुश्च सखा त्वमेव ।\nत्वमेव विद्या द्रविणं त्वमेव\nत्वमेव सर्वं मम देवदेव ॥',
  E'tvameva mātā ca pitā tvameva\ntvameva bandhuśca sakhā tvameva |\ntvameva vidyā draviṇaṁ tvameva\ntvameva sarvaṁ mama devadeva ||',
  '{"en":"You alone are my mother and my father, my kin and my friend, my knowledge and my wealth — you are my everything, O God of gods.","te":"నీవే నా తల్లి, నీవే తండ్రి, నీవే బంధువు, నీవే స్నేహితుడు, నీవే విద్య, నీవే సంపద — ఓ దేవదేవా, నాకు సర్వమూ నీవే."}',
  410
),
(
  E'kayena-vacha', 'SLOKA', E'Vishnu', E'Kayena Vacha (offering at the end of puja)',
  '{"te":"కాయేన వాచా","hi":"कायेन वाचा"}',
  E'కాయేన వాచా మనసేంద్రియైర్వా\nబుద్ధ్యాత్మనా వా ప్రకృతేః స్వభావాత్ ।\nకరోమి యద్యత్సకలం పరస్మై\nనారాయణాయేతి సమర్పయామి ॥',
  E'कायेन वाचा मनसेन्द्रियैर्वा\nबुद्ध्यात्मना वा प्रकृतेः स्वभावात् ।\nकरोमि यद्यत्सकलं परस्मै\nनारायणायेति समर्पयामि ॥',
  E'kāyena vācā manasendriyairvā\nbuddhyātmanā vā prakṛteḥ svabhāvāt |\nkaromi yadyatsakalaṁ parasmai\nnārāyaṇāyeti samarpayāmi ||',
  '{"en":"Whatever I do — by body, speech, mind or senses, by intellect or by my own nature — I offer it all to the Supreme Narayana. Usually recited at the end of a puja.","te":"శరీరంతో, మాటతో, మనస్సుతో, ఇంద్రియాలతో, బుద్ధితో లేదా స్వభావం వల్ల నేను చేసే ప్రతి పనినీ పరమాత్ముడైన నారాయణునికే సమర్పిస్తున్నాను. సాధారణంగా పూజ చివర చదువుతారు."}',
  420
),
(
  E'karacharana-kritam', 'SLOKA', E'Shiva', E'Karacharana Kritam (prayer for forgiveness)',
  '{"te":"కరచరణకృతం","hi":"करचरणकृतम्"}',
  E'కరచరణకృతం వా కాయజం కర్మజం వా\nశ్రవణనయనజం వా మానసం వాపరాధమ్ ।\nవిహితమవిహితం వా సర్వమేతత్క్షమస్వ\nజయ జయ కరుణాబ్ధే శ్రీమహాదేవ శంభో ॥',
  E'करचरणकृतं वा कायजं कर्मजं वा\nश्रवणनयनजं वा मानसं वापराधम् ।\nविहितमविहितं वा सर्वमेतत्क्षमस्व\nजय जय करुणाब्धे श्रीमहादेव शम्भो ॥',
  E'karacaraṇakṛtaṁ vā kāyajaṁ karmajaṁ vā\nśravaṇanayanajaṁ vā mānasaṁ vāparādham |\nvihitamavihitaṁ vā sarvametatkṣamasva\njaya jaya karuṇābdhe śrīmahādeva śambho ||',
  '{"en":"A prayer for forgiveness: whatever wrongs I have done with hands and feet, body or actions, ears and eyes or mind — whether done or left undone — forgive them all, O ocean of compassion, Mahadeva, Shambhu.","te":"క్షమాపణ ప్రార్థన: చేతులు, కాళ్లతో, శరీరంతో, కర్మలతో, చెవులు, కళ్లతో లేదా మనస్సుతో చేసిన తప్పులు — చేయవలసినవి చేయకపోయినా, చేయకూడనివి చేసినా — అన్నింటినీ క్షమించు, కరుణాసముద్రా, శ్రీ మహాదేవా, శంభో."}',
  430
),
(
  E'ramaskandam', 'SLOKA', null, E'Ramaskandam Hanumantam (before sleep)',
  '{"te":"రామస్కందం హనూమంతం","hi":"रामस्कन्दं हनूमन्तम्"}',
  E'రామస్కందం హనూమంతం వైనతేయం వృకోదరమ్ ।\nశయనే యః స్మరేన్నిత్యం దుఃస్వప్నం తస్య నశ్యతి ॥',
  E'रामस्कन्दं हनूमन्तं वैनतेयं वृकोदरम् ।\nशयने यः स्मरेन्नित्यं दुःस्वप्नं तस्य नश्यति ॥',
  E'rāmaskandaṁ hanūmantaṁ vainateyaṁ vṛkodaram |\nśayane yaḥ smarennityaṁ duḥsvapnaṁ tasya naśyati ||',
  '{"en":"Said at bedtime: whoever remembers Rama, Skanda, Hanuman, Garuda and Bhima before sleep is freed from bad dreams.","te":"నిద్రపోయే ముందు: రాముడు, స్కందుడు, హనుమంతుడు, గరుత్మంతుడు, భీముడు — వీరిని నిద్రకు ముందు స్మరించేవారికి దుఃస్వప్నాలు రావు."}',
  440
),
(
  E'sarve-bhavantu-sukhinah', 'SLOKA', null, E'Sarve Bhavantu Sukhinah',
  '{"te":"సర్వే భవంతు సుఖినః","hi":"सर्वे भवन्तु सुखिनः"}',
  E'సర్వే భవంతు సుఖినః సర్వే సంతు నిరామయాః ।\nసర్వే భద్రాణి పశ్యంతు మా కశ్చిద్దుఃఖభాగ్భవేత్ ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ।\nसर्वे भद्राणि पश्यन्तु मा कश्चिद्दुःखभाग्भवेत् ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'sarve bhavantu sukhinaḥ sarve santu nirāmayāḥ |\nsarve bhadrāṇi paśyantu mā kaścidduḥkhabhāgbhavet ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"May all be happy, may all be free from illness, may all see what is good, may no one suffer. Om peace, peace, peace.","te":"అందరూ సుఖంగా ఉండాలి, అందరూ ఆరోగ్యంగా ఉండాలి, అందరూ మంచినే చూడాలి, ఎవ్వరూ దుఃఖపడకూడదు. ఓం శాంతిః శాంతిః శాంతిః."}',
  450
),
(
  E'gananam-tva', 'VEDA_MANTRA', E'Ganesha', E'Gananam Tva Ganapatim (Rig Veda)',
  '{"te":"గణానాం త్వా గణపతిం","hi":"गणानां त्वा गणपतिम्"}',
  E'ఓం గణానాం త్వా గణపతిం హవామహే\nకవిం కవీనాముపమశ్రవస్తమమ్ ।\nజ్యేష్ఠరాజం బ్రహ్మణాం బ్రహ్మణస్పత\nఆ నః శృణ్వన్నూతిభిః సీద సాదనమ్ ॥\nఓం మహాగణపతయే నమః ॥',
  E'ॐ गणानां त्वा गणपतिं हवामहे\nकविं कवीनामुपमश्रवस्तमम् ।\nज्येष्ठराजं ब्रह्मणां ब्रह्मणस्पत\nआ नः शृण्वन्नूतिभिः सीद सादनम् ॥\nॐ महागणपतये नमः ॥',
  E'oṁ gaṇānāṁ tvā gaṇapatiṁ havāmahe\nkaviṁ kavīnāmupamaśravastamam |\njyeṣṭharājaṁ brahmaṇāṁ brahmaṇaspata\nā naḥ śṛṇvannūtibhiḥ sīda sādanam ||\noṁ mahāgaṇapataye namaḥ ||',
  '{"en":"Rig Veda 2.23.1, chanted at the start of a puja: we invoke you, Ganapati, lord of the hosts, seer of seers, of highest renown, eldest king of prayers — hear us and come sit here with your protection.","te":"ఋగ్వేదం (2.23.1), పూజ ప్రారంభంలో చదివేది: గణాలకు అధిపతీ, కవులలో కవీ, సాటిలేని కీర్తిమంతుడా, మంత్రాలకు జ్యేష్ఠరాజా, బ్రహ్మణస్పతీ — మా పిలుపు విని నీ రక్షణతో ఇక్కడ ఆసీనుడివి కమ్ము."}',
  210
),
(
  E'asato-ma-sadgamaya', 'VEDA_MANTRA', null, E'Asato Ma Sadgamaya',
  '{"te":"అసతో మా సద్గమయ","hi":"असतो मा सद्गमय"}',
  E'ఓం అసతో మా సద్గమయ ।\nతమసో మా జ్యోతిర్గమయ ।\nమృత్యోర్మాఽమృతం గమయ ।\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ असतो मा सद्गमय ।\nतमसो मा ज्योतिर्गमय ।\nमृत्योर्माऽमृतं गमय ।\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ asato mā sadgamaya |\ntamaso mā jyotirgamaya |\nmṛtyormā''mṛtaṁ gamaya |\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"From the Brihadaranyaka Upanishad: lead me from the unreal to the real, from darkness to light, from death to immortality.","te":"బృహదారణ్యక ఉపనిషత్తు నుండి: అసత్యం నుండి సత్యానికి, చీకటి నుండి వెలుగుకు, మృత్యువు నుండి అమృతత్వానికి నన్ను నడిపించు."}',
  220
),
(
  E'purnamadah', 'VEDA_MANTRA', null, E'Purnamadah Purnamidam (Isha shanti mantra)',
  '{"te":"పూర్ణమదః పూర్ణమిదం","hi":"पूर्णमदः पूर्णमिदम्"}',
  E'ఓం పూర్ణమదః పూర్ణమిదం పూర్ణాత్పూర్ణముదచ్యతే ।\nపూర్ణస్య పూర్ణమాదాయ పూర్ణమేవావశిష్యతే ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ पूर्णमदः पूर्णमिदं पूर्णात्पूर्णमुदच्यते ।\nपूर्णस्य पूर्णमादाय पूर्णमेवावशिष्यते ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ pūrṇamadaḥ pūrṇamidaṁ pūrṇātpūrṇamudacyate |\npūrṇasya pūrṇamādāya pūrṇamevāvaśiṣyate ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"Shanti mantra of the Isha Upanishad: that is whole, this is whole; from the whole the whole arises; taking the whole from the whole, the whole remains.","te":"ఈశావాస్య ఉపనిషత్తు శాంతి మంత్రం: అది పూర్ణం, ఇది పూర్ణం; పూర్ణం నుండి పూర్ణం ఉద్భవిస్తుంది; పూర్ణం నుండి పూర్ణాన్ని తీసినా పూర్ణమే మిగులుతుంది."}',
  230
),
(
  E'bhadram-karnebhih', 'VEDA_MANTRA', null, E'Bhadram Karnebhih (shanti mantra)',
  '{"te":"భద్రం కర్ణేభిః","hi":"भद्रं कर्णेभिः"}',
  E'ఓం భద్రం కర్ణేభిః శృణుయామ దేవాః ।\nభద్రం పశ్యేమాక్షభిర్యజత్రాః ।\nస్థిరైరంగైస్తుష్టువాంసస్తనూభిః ।\nవ్యశేమ దేవహితం యదాయుః ॥\n\nస్వస్తి న ఇంద్రో వృద్ధశ్రవాః ।\nస్వస్తి నః పూషా విశ్వవేదాః ।\nస్వస్తి నస్తార్క్ష్యో అరిష్టనేమిః ।\nస్వస్తి నో బృహస్పతిర్దధాతు ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ भद्रं कर्णेभिः शृणुयाम देवाः ।\nभद्रं पश्येमाक्षभिर्यजत्राः ।\nस्थिरैरङ्गैस्तुष्टुवांसस्तनूभिः ।\nव्यशेम देवहितं यदायुः ॥\n\nस्वस्ति न इन्द्रो वृद्धश्रवाः ।\nस्वस्ति नः पूषा विश्ववेदाः ।\nस्वस्ति नस्तार्क्ष्यो अरिष्टनेमिः ।\nस्वस्ति नो बृहस्पतिर्दधातु ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ bhadraṁ karṇebhiḥ śṛṇuyāma devāḥ |\nbhadraṁ paśyemākṣabhiryajatrāḥ |\nsthirairaṅgaistuṣṭuvāṁsastanūbhiḥ |\nvyaśema devahitaṁ yadāyuḥ ||\n\nsvasti na indro vṛddhaśravāḥ |\nsvasti naḥ pūṣā viśvavedāḥ |\nsvasti nastārkṣyo ariṣṭanemiḥ |\nsvasti no bṛhaspatirdadhātu ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"Shanti mantra (Rig Veda): O gods, may we hear what is auspicious with our ears and see what is auspicious with our eyes; may we live our allotted life praising you with steady limbs. May Indra, Pushan, Garuda and Brihaspati grant us well-being.","te":"శాంతి మంత్రం (ఋగ్వేదం): దేవతలారా, మా చెవులతో శుభాన్నే విందాం, మా కళ్లతో శుభాన్నే చూద్దాం; దృఢమైన శరీరంతో మిమ్మల్ని స్తుతిస్తూ దేవతలు ఇచ్చిన ఆయుష్షును గడుపుదాం. ఇంద్రుడు, పూషుడు, గరుడుడు, బృహస్పతి మాకు శుభం కలిగించుగాక."}',
  240
),
(
  E'sham-no-mitrah', 'VEDA_MANTRA', null, E'Sham No Mitrah (Taittiriya shanti mantra)',
  '{"te":"శం నో మిత్రః","hi":"शं नो मित्रः"}',
  E'ఓం శం నో మిత్రః శం వరుణః । శం నో భవత్వర్యమా ।\nశం న ఇంద్రో బృహస్పతిః । శం నో విష్ణురురుక్రమః ।\nనమో బ్రహ్మణే । నమస్తే వాయో । త్వమేవ ప్రత్యక్షం బ్రహ్మాసి ।\nత్వమేవ ప్రత్యక్షం బ్రహ్మ వదిష్యామి । ఋతం వదిష్యామి । సత్యం వదిష్యామి ।\nతన్మామవతు । తద్వక్తారమవతు । అవతు మామ్ । అవతు వక్తారమ్ ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ शं नो मित्रः शं वरुणः । शं नो भवत्वर्यमा ।\nशं न इन्द्रो बृहस्पतिः । शं नो विष्णुरुरुक्रमः ।\nनमो ब्रह्मणे । नमस्ते वायो । त्वमेव प्रत्यक्षं ब्रह्मासि ।\nत्वमेव प्रत्यक्षं ब्रह्म वदिष्यामि । ऋतं वदिष्यामि । सत्यं वदिष्यामि ।\nतन्मामवतु । तद्वक्तारमवतु । अवतु माम् । अवतु वक्तारम् ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ śaṁ no mitraḥ śaṁ varuṇaḥ | śaṁ no bhavatvaryamā |\nśaṁ na indro bṛhaspatiḥ | śaṁ no viṣṇururukramaḥ |\nnamo brahmaṇe | namaste vāyo | tvameva pratyakṣaṁ brahmāsi |\ntvameva pratyakṣaṁ brahma vadiṣyāmi | ṛtaṁ vadiṣyāmi | satyaṁ vadiṣyāmi |\ntanmāmavatu | tadvaktāramavatu | avatu mām | avatu vaktāram ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"Opening of the Taittiriya Upanishad: may Mitra, Varuna, Aryama, Indra, Brihaspati and the wide-striding Vishnu be gracious to us. Salutations to Brahman and to Vayu, who is Brahman made visible. I shall speak what is right and true — may it protect me and protect the teacher.","te":"తైత్తిరీయ ఉపనిషత్తు ప్రారంభం: మిత్రుడు, వరుణుడు, అర్యముడు, ఇంద్రుడు, బృహస్పతి, త్రివిక్రముడైన విష్ణువు మాకు శుభం కలిగించుగాక. బ్రహ్మకు, ప్రత్యక్ష బ్రహ్మమైన వాయువుకు నమస్కారం. ఋతాన్నే, సత్యాన్నే పలుకుతాను — అది నన్నూ, గురువునూ రక్షించుగాక."}',
  250
),
(
  E'dyauh-shantih', 'VEDA_MANTRA', null, E'Dyauh Shantih (shanti mantra)',
  '{"te":"ద్యౌః శాంతిః","hi":"द्यौः शान्तिः"}',
  E'ఓం ద్యౌః శాంతిరంతరిక్షం శాంతిః పృథివీ శాంతిరాపః శాంతిరోషధయః శాంతిః ।\nవనస్పతయః శాంతిర్విశ్వేదేవాః శాంతిర్బ్రహ్మ శాంతిః సర్వం శాంతిః శాంతిరేవ శాంతిః సా మా శాంతిరేధి ॥\nఓం శాంతిః శాంతిః శాంతిః ॥',
  E'ॐ द्यौः शान्तिरन्तरिक्षं शान्तिः पृथिवी शान्तिरापः शान्तिरोषधयः शान्तिः ।\nवनस्पतयः शान्तिर्विश्वेदेवाः शान्तिर्ब्रह्म शान्तिः सर्वं शान्तिः शान्तिरेव शान्तिः सा मा शान्तिरेधि ॥\nॐ शान्तिः शान्तिः शान्तिः ॥',
  E'oṁ dyauḥ śāntirantarikṣaṁ śāntiḥ pṛthivī śāntirāpaḥ śāntiroṣadhayaḥ śāntiḥ |\nvanaspatayaḥ śāntirviśvedevāḥ śāntirbrahma śāntiḥ sarvaṁ śāntiḥ śāntireva śāntiḥ sā mā śāntiredhi ||\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
  '{"en":"Shanti mantra (Yajur Veda): may there be peace in the heavens, in the sky and on earth; peace in the waters, herbs and trees; peace among all the gods and in Brahman; peace everywhere — and may that peace come to me.","te":"శాంతి మంత్రం (యజుర్వేదం): ద్యులోకంలో, అంతరిక్షంలో, భూమిపై శాంతి; జలాలలో, ఓషధులలో, వృక్షాలలో శాంతి; దేవతలందరిలో, బ్రహ్మలో శాంతి; సర్వత్రా శాంతి — ఆ శాంతి నాకూ కలుగుగాక."}',
  260
),
(
  E'devata-gayatri-mantras', 'VEDA_MANTRA', null, E'Gayatri mantras of the deities',
  '{"te":"దేవతా గాయత్రీ మంత్రాలు","hi":"देवता गायत्री मन्त्राः"}',
  E'గణేశ గాయత్రీ\nఓం ఏకదంతాయ విద్మహే వక్రతుండాయ ధీమహి ।\nతన్నో దంతిః ప్రచోదయాత్ ॥\n\nవిష్ణు గాయత్రీ\nఓం నారాయణాయ విద్మహే వాసుదేవాయ ధీమహి ।\nతన్నో విష్ణుః ప్రచోదయాత్ ॥\n\nశివ గాయత్రీ\nఓం తత్పురుషాయ విద్మహే మహాదేవాయ ధీమహి ।\nతన్నో రుద్రః ప్రచోదయాత్ ॥\n\nలక్ష్మీ గాయత్రీ\nఓం మహాలక్ష్మ్యై చ విద్మహే విష్ణుపత్న్యై చ ధీమహి ।\nతన్నో లక్ష్మీః ప్రచోదయాత్ ॥\n\nసరస్వతీ గాయత్రీ\nఓం వాగ్దేవ్యై చ విద్మహే విరించిపత్న్యై చ ధీమహి ।\nతన్నో వాణీ ప్రచోదయాత్ ॥\n\nదుర్గా గాయత్రీ\nఓం కాత్యాయనాయ విద్మహే కన్యకుమారి ధీమహి ।\nతన్నో దుర్గిః ప్రచోదయాత్ ॥\n\nరామ గాయత్రీ\nఓం దాశరథాయ విద్మహే సీతావల్లభాయ ధీమహి ।\nతన్నో రామః ప్రచోదయాత్ ॥\n\nకృష్ణ గాయత్రీ\nఓం దేవకీనందనాయ విద్మహే వాసుదేవాయ ధీమహి ।\nతన్నః కృష్ణః ప్రచోదయాత్ ॥\n\nహనుమాన్ గాయత్రీ\nఓం ఆంజనేయాయ విద్మహే వాయుపుత్రాయ ధీమహి ।\nతన్నో హనుమత్ ప్రచోదయాత్ ॥\n\nసూర్య గాయత్రీ\nఓం భాస్కరాయ విద్మహే మహాద్యుతికరాయ ధీమహి ।\nతన్నో ఆదిత్యః ప్రచోదయాత్ ॥',
  E'गणेश गायत्री\nॐ एकदन्ताय विद्महे वक्रतुण्डाय धीमहि ।\nतन्नो दन्तिः प्रचोदयात् ॥\n\nविष्णु गायत्री\nॐ नारायणाय विद्महे वासुदेवाय धीमहि ।\nतन्नो विष्णुः प्रचोदयात् ॥\n\nशिव गायत्री\nॐ तत्पुरुषाय विद्महे महादेवाय धीमहि ।\nतन्नो रुद्रः प्रचोदयात् ॥\n\nलक्ष्मी गायत्री\nॐ महालक्ष्म्यै च विद्महे विष्णुपत्न्यै च धीमहि ।\nतन्नो लक्ष्मीः प्रचोदयात् ॥\n\nसरस्वती गायत्री\nॐ वाग्देव्यै च विद्महे विरिञ्चिपत्न्यै च धीमहि ।\nतन्नो वाणी प्रचोदयात् ॥\n\nदुर्गा गायत्री\nॐ कात्यायनाय विद्महे कन्यकुमारि धीमहि ।\nतन्नो दुर्गिः प्रचोदयात् ॥\n\nराम गायत्री\nॐ दाशरथाय विद्महे सीतावल्लभाय धीमहि ।\nतन्नो रामः प्रचोदयात् ॥\n\nकृष्ण गायत्री\nॐ देवकीनन्दनाय विद्महे वासुदेवाय धीमहि ।\nतन्नः कृष्णः प्रचोदयात् ॥\n\nहनुमान् गायत्री\nॐ आञ्जनेयाय विद्महे वायुपुत्राय धीमहि ।\nतन्नो हनुमत् प्रचोदयात् ॥\n\nसूर्य गायत्री\nॐ भास्कराय विद्महे महाद्युतिकराय धीमहि ।\nतन्नो आदित्यः प्रचोदयात् ॥',
  E'gaṇeśa gāyatrī\noṁ ekadantāya vidmahe vakratuṇḍāya dhīmahi |\ntanno dantiḥ pracodayāt ||\n\nviṣṇu gāyatrī\noṁ nārāyaṇāya vidmahe vāsudevāya dhīmahi |\ntanno viṣṇuḥ pracodayāt ||\n\nśiva gāyatrī\noṁ tatpuruṣāya vidmahe mahādevāya dhīmahi |\ntanno rudraḥ pracodayāt ||\n\nlakṣmī gāyatrī\noṁ mahālakṣmyai ca vidmahe viṣṇupatnyai ca dhīmahi |\ntanno lakṣmīḥ pracodayāt ||\n\nsarasvatī gāyatrī\noṁ vāgdevyai ca vidmahe viriñcipatnyai ca dhīmahi |\ntanno vāṇī pracodayāt ||\n\ndurgā gāyatrī\noṁ kātyāyanāya vidmahe kanyakumāri dhīmahi |\ntanno durgiḥ pracodayāt ||\n\nrāma gāyatrī\noṁ dāśarathāya vidmahe sītāvallabhāya dhīmahi |\ntanno rāmaḥ pracodayāt ||\n\nkṛṣṇa gāyatrī\noṁ devakīnandanāya vidmahe vāsudevāya dhīmahi |\ntannaḥ kṛṣṇaḥ pracodayāt ||\n\nhanumān gāyatrī\noṁ āñjaneyāya vidmahe vāyuputrāya dhīmahi |\ntanno hanumat pracodayāt ||\n\nsūrya gāyatrī\noṁ bhāskarāya vidmahe mahādyutikarāya dhīmahi |\ntanno ādityaḥ pracodayāt ||',
  '{"en":"Gayatri mantras of the main deities, each in the pattern ''may we know …, may we meditate on …, may that deity inspire us''. Chant the one for the deity you are worshipping.","te":"ప్రధాన దేవతల గాయత్రీ మంత్రాలు — ''ఆ దేవతను తెలుసుకుందాం, ధ్యానిద్దాం, ఆ దేవత మమ్మల్ని ప్రేరేపించుగాక'' అనే అర్థంతో. మీరు పూజించే దేవత గాయత్రిని జపించండి."}',
  270
),
(
  E'ganesha-pancharatnam', 'STOTRAM', E'Ganesha', E'Ganesha Pancharatnam',
  '{"te":"గణేశపంచరత్నం","hi":"गणेशपञ्चरत्नम्"}',
  E'ముదాకరాత్తమోదకం సదా విముక్తిసాధకం\nకలాధరావతంసకం విలాసిలోకరక్షకమ్ ।\nఅనాయకైకనాయకం వినాశితేభదైత్యకం\nనతాశుభాశునాశకం నమామి తం వినాయకమ్ ॥ 1 ॥\n\nనతేతరాతిభీకరం నవోదితార్కభాస్వరం\nనమత్సురారినిర్జరం నతాధికాపదుద్ధరమ్ ।\nసురేశ్వరం నిధీశ్వరం గజేశ్వరం గణేశ్వరం\nమహేశ్వరం తమాశ్రయే పరాత్పరం నిరంతరమ్ ॥ 2 ॥\n\nసమస్తలోకశంకరం నిరస్తదైత్యకుంజరం\nదరేతరోదరం వరం వరేభవక్త్రమక్షరమ్ ।\nకృపాకరం క్షమాకరం ముదాకరం యశస్కరం\nమనస్కరం నమస్కృతాం నమస్కరోమి భాస్వరమ్ ॥ 3 ॥\n\nఅకించనార్తిమార్జనం చిరంతనోక్తిభాజనం\nపురారిపూర్వనందనం సురారిగర్వచర్వణమ్ ।\nప్రపంచనాశభీషణం ధనంజయాదిభూషణం\nకపోలదానవారణం భజే పురాణవారణమ్ ॥ 4 ॥\n\nనితాంతకాంతదంతకాంతిమంతకాంతకాత్మజమ్\nఅచింత్యరూపమంతహీనమంతరాయకృంతనమ్ ।\nహృదంతరే నిరంతరం వసంతమేవ యోగినాం\nతమేకదంతమేవ తం విచింతయామి సంతతమ్ ॥ 5 ॥\n\nమహాగణేశపంచరత్నమాదరేణ యోఽన్వహం\nప్రజల్పతి ప్రభాతకే హృది స్మరన్ గణేశ్వరమ్ ।\nఅరోగతామదోషతాం సుసాహితీం సుపుత్రతాం\nసమాహితాయురష్టభూతిమభ్యుపైతి సోఽచిరాత్ ॥',
  E'मुदाकरात्तमोदकं सदा विमुक्तिसाधकं\nकलाधरावतंसकं विलासिलोकरक्षकम् ।\nअनायकैकनायकं विनाशितेभदैत्यकं\nनताशुभाशुनाशकं नमामि तं विनायकम् ॥ १ ॥\n\nनतेतरातिभीकरं नवोदितार्कभास्वरं\nनमत्सुरारिनिर्जरं नताधिकापदुद्धरम् ।\nसुरेश्वरं निधीश्वरं गजेश्वरं गणेश्वरं\nमहेश्वरं तमाश्रये परात्परं निरन्तरम् ॥ २ ॥\n\nसमस्तलोकशङ्करं निरस्तदैत्यकुञ्जरं\nदरेतरोदरं वरं वरेभवक्त्रमक्षरम् ।\nकृपाकरं क्षमाकरं मुदाकरं यशस्करं\nमनस्करं नमस्कृतां नमस्करोमि भास्वरम् ॥ ३ ॥\n\nअकिञ्चनार्तिमार्जनं चिरन्तनोक्तिभाजनं\nपुरारिपूर्वनन्दनं सुरारिगर्वचर्वणम् ।\nप्रपञ्चनाशभीषणं धनञ्जयादिभूषणं\nकपोलदानवारणं भजे पुराणवारणम् ॥ ४ ॥\n\nनितान्तकान्तदन्तकान्तिमन्तकान्तकात्मजम्\nअचिन्त्यरूपमन्तहीनमन्तरायकृन्तनम् ।\nहृदन्तरे निरन्तरं वसन्तमेव योगिनां\nतमेकदन्तमेव तं विचिन्तयामि सन्ततम् ॥ ५ ॥\n\nमहागणेशपञ्चरत्नमादरेण योऽन्वहं\nप्रजल्पति प्रभातके हृदि स्मरन् गणेश्वरम् ।\nअरोगतामदोषतां सुसाहितीं सुपुत्रतां\nसमाहितायुरष्टभूतिमभ्युपैति सोऽचिरात् ॥',
  E'mudākarāttamodakaṁ sadā vimuktisādhakaṁ\nkalādharāvataṁsakaṁ vilāsilokarakṣakam |\nanāyakaikanāyakaṁ vināśitebhadaityakaṁ\nnatāśubhāśunāśakaṁ namāmi taṁ vināyakam || 1 ||\n\nnatetarātibhīkaraṁ navoditārkabhāsvaraṁ\nnamatsurārinirjaraṁ natādhikāpaduddharam |\nsureśvaraṁ nidhīśvaraṁ gajeśvaraṁ gaṇeśvaraṁ\nmaheśvaraṁ tamāśraye parātparaṁ nirantaram || 2 ||\n\nsamastalokaśaṅkaraṁ nirastadaityakuñjaraṁ\ndaretarodaraṁ varaṁ varebhavaktramakṣaram |\nkṛpākaraṁ kṣamākaraṁ mudākaraṁ yaśaskaraṁ\nmanaskaraṁ namaskṛtāṁ namaskaromi bhāsvaram || 3 ||\n\nakiñcanārtimārjanaṁ cirantanoktibhājanaṁ\npurāripūrvanandanaṁ surārigarvacarvaṇam |\nprapañcanāśabhīṣaṇaṁ dhanañjayādibhūṣaṇaṁ\nkapoladānavāraṇaṁ bhaje purāṇavāraṇam || 4 ||\n\nnitāntakāntadantakāntimantakāntakātmajam\nacintyarūpamantahīnamantarāyakṛntanam |\nhṛdantare nirantaraṁ vasantameva yogināṁ\ntamekadantameva taṁ vicintayāmi santatam || 5 ||\n\nmahāgaṇeśapañcaratnamādareṇa yo''nvahaṁ\nprajalpati prabhātake hṛdi smaran gaṇeśvaram |\narogatāmadoṣatāṁ susāhitīṁ suputratāṁ\nsamāhitāyuraṣṭabhūtimabhyupaiti so''cirāt ||',
  '{"en":"Adi Shankara''s five ''jewel'' verses on Ganesha, best recited in the morning; the closing verse promises health, freedom from faults, learning, good children and long life.","te":"ఆదిశంకరాచార్యులు రచించిన ఐదు రత్నాల వంటి శ్లోకాలు; ఉదయం పఠించడం మంచిది. ఆరోగ్యం, నిర్దోషత్వం, విద్య, సత్సంతానం, దీర్ఘాయుష్షు కలుగుతాయని ఫలశ్రుతి."}',
  210
),
(
  E'lingashtakam', 'STOTRAM', E'Shiva', E'Lingashtakam',
  '{"te":"లింగాష్టకం","hi":"लिङ्गाष्टकम्"}',
  E'బ్రహ్మమురారిసురార్చితలింగం నిర్మలభాసితశోభితలింగమ్ ।\nజన్మజదుఃఖవినాశకలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 1 ॥\n\nదేవమునిప్రవరార్చితలింగం కామదహం కరుణాకరలింగమ్ ।\nరావణదర్పవినాశనలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 2 ॥\n\nసర్వసుగంధిసులేపితలింగం బుద్ధివివర్ధనకారణలింగమ్ ।\nసిద్ధసురాసురవందితలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 3 ॥\n\nకనకమహామణిభూషితలింగం ఫణిపతివేష్టితశోభితలింగమ్ ।\nదక్షసుయజ్ఞవినాశనలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 4 ॥\n\nకుంకుమచందనలేపితలింగం పంకజహారసుశోభితలింగమ్ ।\nసంచితపాపవినాశనలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 5 ॥\n\nదేవగణార్చితసేవితలింగం భావైర్భక్తిభిరేవ చ లింగమ్ ।\nదినకరకోటిప్రభాకరలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 6 ॥\n\nఅష్టదలోపరివేష్టితలింగం సర్వసముద్భవకారణలింగమ్ ।\nఅష్టదరిద్రవినాశితలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 7 ॥\n\nసురగురుసురవరపూజితలింగం సురవనపుష్పసదార్చితలింగమ్ ।\nపరాత్పరం పరమాత్మకలింగం తత్ప్రణమామి సదాశివలింగమ్ ॥ 8 ॥\n\nలింగాష్టకమిదం పుణ్యం యః పఠేచ్ఛివసన్నిధౌ ।\nశివలోకమవాప్నోతి శివేన సహ మోదతే ॥',
  E'ब्रह्ममुरारिसुरार्चितलिङ्गं निर्मलभासितशोभितलिङ्गम् ।\nजन्मजदुःखविनाशकलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ १ ॥\n\nदेवमुनिप्रवरार्चितलिङ्गं कामदहं करुणाकरलिङ्गम् ।\nरावणदर्पविनाशनलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ २ ॥\n\nसर्वसुगन्धिसुलेपितलिङ्गं बुद्धिविवर्धनकारणलिङ्गम् ।\nसिद्धसुरासुरवन्दितलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ३ ॥\n\nकनकमहामणिभूषितलिङ्गं फणिपतिवेष्टितशोभितलिङ्गम् ।\nदक्षसुयज्ञविनाशनलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ४ ॥\n\nकुङ्कुमचन्दनलेपितलिङ्गं पङ्कजहारसुशोभितलिङ्गम् ।\nसञ्चितपापविनाशनलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ५ ॥\n\nदेवगणार्चितसेवितलिङ्गं भावैर्भक्तिभिरेव च लिङ्गम् ।\nदिनकरकोटिप्रभाकरलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ६ ॥\n\nअष्टदलोपरिवेष्टितलिङ्गं सर्वसमुद्भवकारणलिङ्गम् ।\nअष्टदरिद्रविनाशितलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ७ ॥\n\nसुरगुरुसुरवरपूजितलिङ्गं सुरवनपुष्पसदार्चितलिङ्गम् ।\nपरात्परं परमात्मकलिङ्गं तत्प्रणमामि सदाशिवलिङ्गम् ॥ ८ ॥\n\nलिङ्गाष्टकमिदं पुण्यं यः पठेच्छिवसन्निधौ ।\nशिवलोकमवाप्नोति शिवेन सह मोदते ॥',
  E'brahmamurārisurārcitaliṅgaṁ nirmalabhāsitaśobhitaliṅgam |\njanmajaduḥkhavināśakaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 1 ||\n\ndevamunipravarārcitaliṅgaṁ kāmadahaṁ karuṇākaraliṅgam |\nrāvaṇadarpavināśanaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 2 ||\n\nsarvasugandhisulepitaliṅgaṁ buddhivivardhanakāraṇaliṅgam |\nsiddhasurāsuravanditaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 3 ||\n\nkanakamahāmaṇibhūṣitaliṅgaṁ phaṇipativeṣṭitaśobhitaliṅgam |\ndakṣasuyajñavināśanaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 4 ||\n\nkuṅkumacandanalepitaliṅgaṁ paṅkajahārasuśobhitaliṅgam |\nsañcitapāpavināśanaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 5 ||\n\ndevagaṇārcitasevitaliṅgaṁ bhāvairbhaktibhireva ca liṅgam |\ndinakarakoṭiprabhākaraliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 6 ||\n\naṣṭadalopariveṣṭitaliṅgaṁ sarvasamudbhavakāraṇaliṅgam |\naṣṭadaridravināśitaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 7 ||\n\nsuragurusuravarapūjitaliṅgaṁ suravanapuṣpasadārcitaliṅgam |\nparātparaṁ paramātmakaliṅgaṁ tatpraṇamāmi sadāśivaliṅgam || 8 ||\n\nliṅgāṣṭakamidaṁ puṇyaṁ yaḥ paṭhecchivasannidhau |\nśivalokamavāpnoti śivena saha modate ||',
  '{"en":"Eight verses in praise of the Shiva Linga — worshipped by Brahma, Vishnu and the gods, destroyer of the sorrow of birth, anointed with sandal and kumkum. Reciting it near Shiva leads to Shiva’s abode.","te":"శివలింగ మహిమను కీర్తించే ఎనిమిది శ్లోకాలు — బ్రహ్మ, విష్ణు, దేవతలచే పూజింపబడేది, జన్మ దుఃఖాన్ని నశింపజేసేది, గంధ కుంకుమలతో అలంకరింపబడినది. శివ సన్నిధిలో దీనిని పఠించినవారు శివలోకాన్ని పొందుతారు."}',
  220
),
(
  E'shiva-panchakshara-stotram', 'STOTRAM', E'Shiva', E'Shiva Panchakshara Stotram',
  '{"te":"శివపంచాక్షరస్తోత్రం","hi":"शिवपञ्चाक्षरस्तोत्रम्"}',
  E'నాగేంద్రహారాయ త్రిలోచనాయ భస్మాంగరాగాయ మహేశ్వరాయ ।\nనిత్యాయ శుద్ధాయ దిగంబరాయ తస్మై నకారాయ నమః శివాయ ॥ 1 ॥\n\nమందాకినీసలిలచందనచర్చితాయ నందీశ్వరప్రమథనాథమహేశ్వరాయ ।\nమందారపుష్పబహుపుష్పసుపూజితాయ తస్మై మకారాయ నమః శివాయ ॥ 2 ॥\n\nశివాయ గౌరీవదనాబ్జవృందసూర్యాయ దక్షాధ్వరనాశకాయ ।\nశ్రీనీలకంఠాయ వృషధ్వజాయ తస్మై శికారాయ నమః శివాయ ॥ 3 ॥\n\nవసిష్ఠకుంభోద్భవగౌతమార్యమునీంద్రదేవార్చితశేఖరాయ ।\nచంద్రార్కవైశ్వానరలోచనాయ తస్మై వకారాయ నమః శివాయ ॥ 4 ॥\n\nయక్షస్వరూపాయ జటాధరాయ పినాకహస్తాయ సనాతనాయ ।\nదివ్యాయ దేవాయ దిగంబరాయ తస్మై యకారాయ నమః శివాయ ॥ 5 ॥\n\nపంచాక్షరమిదం పుణ్యం యః పఠేచ్ఛివసన్నిధౌ ।\nశివలోకమవాప్నోతి శివేన సహ మోదతే ॥',
  E'नागेन्द्रहाराय त्रिलोचनाय भस्माङ्गरागाय महेश्वराय ।\nनित्याय शुद्धाय दिगम्बराय तस्मै नकाराय नमः शिवाय ॥ १ ॥\n\nमन्दाकिनीसलिलचन्दनचर्चिताय नन्दीश्वरप्रमथनाथमहेश्वराय ।\nमन्दारपुष्पबहुपुष्पसुपूजिताय तस्मै मकाराय नमः शिवाय ॥ २ ॥\n\nशिवाय गौरीवदनाब्जवृन्दसूर्याय दक्षाध्वरनाशकाय ।\nश्रीनीलकण्ठाय वृषध्वजाय तस्मै शिकाराय नमः शिवाय ॥ ३ ॥\n\nवसिष्ठकुम्भोद्भवगौतमार्यमुनीन्द्रदेवार्चितशेखराय ।\nचन्द्रार्कवैश्वानरलोचनाय तस्मै वकाराय नमः शिवाय ॥ ४ ॥\n\nयक्षस्वरूपाय जटाधराय पिनाकहस्ताय सनातनाय ।\nदिव्याय देवाय दिगम्बराय तस्मै यकाराय नमः शिवाय ॥ ५ ॥\n\nपञ्चाक्षरमिदं पुण्यं यः पठेच्छिवसन्निधौ ।\nशिवलोकमवाप्नोति शिवेन सह मोदते ॥',
  E'nāgendrahārāya trilocanāya bhasmāṅgarāgāya maheśvarāya |\nnityāya śuddhāya digambarāya tasmai nakārāya namaḥ śivāya || 1 ||\n\nmandākinīsalilacandanacarcitāya nandīśvarapramathanāthamaheśvarāya |\nmandārapuṣpabahupuṣpasupūjitāya tasmai makārāya namaḥ śivāya || 2 ||\n\nśivāya gaurīvadanābjavṛndasūryāya dakṣādhvaranāśakāya |\nśrīnīlakaṇṭhāya vṛṣadhvajāya tasmai śikārāya namaḥ śivāya || 3 ||\n\nvasiṣṭhakumbhodbhavagautamāryamunīndradevārcitaśekharāya |\ncandrārkavaiśvānaralocanāya tasmai vakārāya namaḥ śivāya || 4 ||\n\nyakṣasvarūpāya jaṭādharāya pinākahastāya sanātanāya |\ndivyāya devāya digambarāya tasmai yakārāya namaḥ śivāya || 5 ||\n\npañcākṣaramidaṁ puṇyaṁ yaḥ paṭhecchivasannidhau |\nśivalokamavāpnoti śivena saha modate ||',
  '{"en":"Adi Shankara''s hymn on the five syllables Na-Ma-Shi-Va-Ya; each verse praises Shiva through one syllable of ''Namah Shivaya''.","te":"ఆదిశంకరాచార్యుల రచన — ''న మ శి వా య'' అనే ఐదు అక్షరాలలో ఒక్కొక్క అక్షరంతో ఒక్కొక్క శ్లోకంలో శివుణ్ణి స్తుతిస్తుంది."}',
  230
),
(
  E'mahalakshmi-ashtakam', 'STOTRAM', E'Lakshmi', E'Mahalakshmi Ashtakam',
  '{"te":"మహాలక్ష్మ్యష్టకం","hi":"महालक्ष्म्यष्टकम्"}',
  E'ఇంద్ర ఉవాచ ।\nనమస్తేఽస్తు మహామాయే శ్రీపీఠే సురపూజితే ।\nశంఖచక్రగదాహస్తే మహాలక్ష్మి నమోఽస్తు తే ॥ 1 ॥\n\nనమస్తే గరుడారూఢే కోలాసురభయంకరి ।\nసర్వపాపహరే దేవి మహాలక్ష్మి నమోఽస్తు తే ॥ 2 ॥\n\nసర్వజ్ఞే సర్వవరదే సర్వదుష్టభయంకరి ।\nసర్వదుఃఖహరే దేవి మహాలక్ష్మి నమోఽస్తు తే ॥ 3 ॥\n\nసిద్ధిబుద్ధిప్రదే దేవి భుక్తిముక్తిప్రదాయిని ।\nమంత్రమూర్తే సదా దేవి మహాలక్ష్మి నమోఽస్తు తే ॥ 4 ॥\n\nఆద్యంతరహితే దేవి ఆద్యశక్తి మహేశ్వరి ।\nయోగజే యోగసంభూతే మహాలక్ష్మి నమోఽస్తు తే ॥ 5 ॥\n\nస్థూలసూక్ష్మమహారౌద్రే మహాశక్తి మహోదరే ।\nమహాపాపహరే దేవి మహాలక్ష్మి నమోఽస్తు తే ॥ 6 ॥\n\nపద్మాసనస్థితే దేవి పరబ్రహ్మస్వరూపిణి ।\nపరమేశి జగన్మాతర్మహాలక్ష్మి నమోఽస్తు తే ॥ 7 ॥\n\nశ్వేతాంబరధరే దేవి నానాలంకారభూషితే ।\nజగత్స్థితే జగన్మాతర్మహాలక్ష్మి నమోఽస్తు తే ॥ 8 ॥\n\nమహాలక్ష్మ్యష్టకం స్తోత్రం యః పఠేద్భక్తిమాన్నరః ।\nసర్వసిద్ధిమవాప్నోతి రాజ్యం ప్రాప్నోతి సర్వదా ॥\n\nఏకకాలే పఠేన్నిత్యం మహాపాపవినాశనమ్ ।\nద్వికాలం యః పఠేన్నిత్యం ధనధాన్యసమన్వితః ॥\n\nత్రికాలం యః పఠేన్నిత్యం మహాశత్రువినాశనమ్ ।\nమహాలక్ష్మీర్భవేన్నిత్యం ప్రసన్నా వరదా శుభా ॥',
  E'इन्द्र उवाच ।\nनमस्तेऽस्तु महामाये श्रीपीठे सुरपूजिते ।\nशङ्खचक्रगदाहस्ते महालक्ष्मि नमोऽस्तु ते ॥ १ ॥\n\nनमस्ते गरुडारूढे कोलासुरभयङ्करि ।\nसर्वपापहरे देवि महालक्ष्मि नमोऽस्तु ते ॥ २ ॥\n\nसर्वज्ञे सर्ववरदे सर्वदुष्टभयङ्करि ।\nसर्वदुःखहरे देवि महालक्ष्मि नमोऽस्तु ते ॥ ३ ॥\n\nसिद्धिबुद्धिप्रदे देवि भुक्तिमुक्तिप्रदायिनि ।\nमन्त्रमूर्ते सदा देवि महालक्ष्मि नमोऽस्तु ते ॥ ४ ॥\n\nआद्यन्तरहिते देवि आद्यशक्ति महेश्वरि ।\nयोगजे योगसम्भूते महालक्ष्मि नमोऽस्तु ते ॥ ५ ॥\n\nस्थूलसूक्ष्ममहारौद्रे महाशक्ति महोदरे ।\nमहापापहरे देवि महालक्ष्मि नमोऽस्तु ते ॥ ६ ॥\n\nपद्मासनस्थिते देवि परब्रह्मस्वरूपिणि ।\nपरमेशि जगन्मातर्महालक्ष्मि नमोऽस्तु ते ॥ ७ ॥\n\nश्वेताम्बरधरे देवि नानालङ्कारभूषिते ।\nजगत्स्थिते जगन्मातर्महालक्ष्मि नमोऽस्तु ते ॥ ८ ॥\n\nमहालक्ष्म्यष्टकं स्तोत्रं यः पठेद्भक्तिमान्नरः ।\nसर्वसिद्धिमवाप्नोति राज्यं प्राप्नोति सर्वदा ॥\n\nएककाले पठेन्नित्यं महापापविनाशनम् ।\nद्विकालं यः पठेन्नित्यं धनधान्यसमन्वितः ॥\n\nत्रिकालं यः पठेन्नित्यं महाशत्रुविनाशनम् ।\nमहालक्ष्मीर्भवेन्नित्यं प्रसन्ना वरदा शुभा ॥',
  E'indra uvāca |\nnamaste''stu mahāmāye śrīpīṭhe surapūjite |\nśaṅkhacakragadāhaste mahālakṣmi namo''stu te || 1 ||\n\nnamaste garuḍārūḍhe kolāsurabhayaṅkari |\nsarvapāpahare devi mahālakṣmi namo''stu te || 2 ||\n\nsarvajñe sarvavarade sarvaduṣṭabhayaṅkari |\nsarvaduḥkhahare devi mahālakṣmi namo''stu te || 3 ||\n\nsiddhibuddhiprade devi bhuktimuktipradāyini |\nmantramūrte sadā devi mahālakṣmi namo''stu te || 4 ||\n\nādyantarahite devi ādyaśakti maheśvari |\nyogaje yogasambhūte mahālakṣmi namo''stu te || 5 ||\n\nsthūlasūkṣmamahāraudre mahāśakti mahodare |\nmahāpāpahare devi mahālakṣmi namo''stu te || 6 ||\n\npadmāsanasthite devi parabrahmasvarūpiṇi |\nparameśi jaganmātarmahālakṣmi namo''stu te || 7 ||\n\nśvetāmbaradhare devi nānālaṅkārabhūṣite |\njagatsthite jaganmātarmahālakṣmi namo''stu te || 8 ||\n\nmahālakṣmyaṣṭakaṁ stotraṁ yaḥ paṭhedbhaktimānnaraḥ |\nsarvasiddhimavāpnoti rājyaṁ prāpnoti sarvadā ||\n\nekakāle paṭhennityaṁ mahāpāpavināśanam |\ndvikālaṁ yaḥ paṭhennityaṁ dhanadhānyasamanvitaḥ ||\n\ntrikālaṁ yaḥ paṭhennityaṁ mahāśatruvināśanam |\nmahālakṣmīrbhavennityaṁ prasannā varadā śubhā ||',
  '{"en":"Indra''s hymn to Mahalakshmi (Padma Purana): salutations to the great goddess who holds conch, discus and mace, removes all sins and sorrows, and grants success, wisdom, prosperity and liberation.","te":"ఇంద్రుడు చేసిన మహాలక్ష్మీ స్తుతి (పద్మ పురాణం): శంఖ చక్ర గదాధారిణి, సర్వ పాపాలు, దుఃఖాలు హరించేది, సిద్ధి, బుద్ధి, భోగం, మోక్షం ఇచ్చే మహాలక్ష్మికి నమస్కారం."}',
  240
),
(
  E'navagraha-stotram', 'STOTRAM', E'Navagraha', E'Navagraha Stotram',
  '{"te":"నవగ్రహస్తోత్రం","hi":"नवग्रहस्तोत्रम्"}',
  E'జపాకుసుమసంకాశం కాశ్యపేయం మహాద్యుతిమ్ ।\nతమోఽరిం సర్వపాపఘ్నం ప్రణతోఽస్మి దివాకరమ్ ॥ 1 ॥\n\nదధిశంఖతుషారాభం క్షీరోదార్ణవసంభవమ్ ।\nనమామి శశినం సోమం శంభోర్ముకుటభూషణమ్ ॥ 2 ॥\n\nధరణీగర్భసంభూతం విద్యుత్కాంతిసమప్రభమ్ ।\nకుమారం శక్తిహస్తం తం మంగళం ప్రణమామ్యహమ్ ॥ 3 ॥\n\nప్రియంగుకలికాశ్యామం రూపేణాప్రతిమం బుధమ్ ।\nసౌమ్యం సౌమ్యగుణోపేతం తం బుధం ప్రణమామ్యహమ్ ॥ 4 ॥\n\nదేవానాం చ ఋషీణాం చ గురుం కాంచనసన్నిభమ్ ।\nబుద్ధిభూతం త్రిలోకేశం తం నమామి బృహస్పతిమ్ ॥ 5 ॥\n\nహిమకుందమృణాలాభం దైత్యానాం పరమం గురుమ్ ।\nసర్వశాస్త్రప్రవక్తారం భార్గవం ప్రణమామ్యహమ్ ॥ 6 ॥\n\nనీలాంజనసమాభాసం రవిపుత్రం యమాగ్రజమ్ ।\nఛాయామార్తండసంభూతం తం నమామి శనైశ్చరమ్ ॥ 7 ॥\n\nఅర్ధకాయం మహావీర్యం చంద్రాదిత్యవిమర్దనమ్ ।\nసింహికాగర్భసంభూతం తం రాహుం ప్రణమామ్యహమ్ ॥ 8 ॥\n\nపలాశపుష్పసంకాశం తారకాగ్రహమస్తకమ్ ।\nరౌద్రం రౌద్రాత్మకం ఘోరం తం కేతుం ప్రణమామ్యహమ్ ॥ 9 ॥\n\nఇతి వ్యాసముఖోద్గీతం యః పఠేత్సుసమాహితః ।\nదివా వా యది వా రాత్రౌ విఘ్నశాంతిర్భవిష్యతి ॥\n\nనరనారీనృపాణాం చ భవేద్దుఃస్వప్ననాశనమ్ ।\nఐశ్వర్యమతులం తేషామారోగ్యం పుష్టివర్ధనమ్ ॥\n\nగ్రహనక్షత్రజాః పీడాస్తస్కరాగ్నిసముద్భవాః ।\nతాః సర్వాః ప్రశమం యాంతి వ్యాసో బ్రూతే న సంశయః ॥',
  E'जपाकुसुमसङ्काशं काश्यपेयं महाद्युतिम् ।\nतमोऽरिं सर्वपापघ्नं प्रणतोऽस्मि दिवाकरम् ॥ १ ॥\n\nदधिशङ्खतुषाराभं क्षीरोदार्णवसम्भवम् ।\nनमामि शशिनं सोमं शम्भोर्मुकुटभूषणम् ॥ २ ॥\n\nधरणीगर्भसम्भूतं विद्युत्कान्तिसमप्रभम् ।\nकुमारं शक्तिहस्तं तं मङ्गलं प्रणमाम्यहम् ॥ ३ ॥\n\nप्रियङ्गुकलिकाश्यामं रूपेणाप्रतिमं बुधम् ।\nसौम्यं सौम्यगुणोपेतं तं बुधं प्रणमाम्यहम् ॥ ४ ॥\n\nदेवानां च ऋषीणां च गुरुं काञ्चनसन्निभम् ।\nबुद्धिभूतं त्रिलोकेशं तं नमामि बृहस्पतिम् ॥ ५ ॥\n\nहिमकुन्दमृणालाभं दैत्यानां परमं गुरुम् ।\nसर्वशास्त्रप्रवक्तारं भार्गवं प्रणमाम्यहम् ॥ ६ ॥\n\nनीलाञ्जनसमाभासं रविपुत्रं यमाग्रजम् ।\nछायामार्तण्डसम्भूतं तं नमामि शनैश्चरम् ॥ ७ ॥\n\nअर्धकायं महावीर्यं चन्द्रादित्यविमर्दनम् ।\nसिंहिकागर्भसम्भूतं तं राहुं प्रणमाम्यहम् ॥ ८ ॥\n\nपलाशपुष्पसङ्काशं तारकाग्रहमस्तकम् ।\nरौद्रं रौद्रात्मकं घोरं तं केतुं प्रणमाम्यहम् ॥ ९ ॥\n\nइति व्यासमुखोद्गीतं यः पठेत्सुसमाहितः ।\nदिवा वा यदि वा रात्रौ विघ्नशान्तिर्भविष्यति ॥\n\nनरनारीनृपाणां च भवेद्दुःस्वप्ननाशनम् ।\nऐश्वर्यमतुलं तेषामारोग्यं पुष्टिवर्धनम् ॥\n\nग्रहनक्षत्रजाः पीडास्तस्कराग्निसमुद्भवाः ।\nताः सर्वाः प्रशमं यान्ति व्यासो ब्रूते न संशयः ॥',
  E'japākusumasaṅkāśaṁ kāśyapeyaṁ mahādyutim |\ntamo''riṁ sarvapāpaghnaṁ praṇato''smi divākaram || 1 ||\n\ndadhiśaṅkhatuṣārābhaṁ kṣīrodārṇavasambhavam |\nnamāmi śaśinaṁ somaṁ śambhormukuṭabhūṣaṇam || 2 ||\n\ndharaṇīgarbhasambhūtaṁ vidyutkāntisamaprabham |\nkumāraṁ śaktihastaṁ taṁ maṅgalaṁ praṇamāmyaham || 3 ||\n\npriyaṅgukalikāśyāmaṁ rūpeṇāpratimaṁ budham |\nsaumyaṁ saumyaguṇopetaṁ taṁ budhaṁ praṇamāmyaham || 4 ||\n\ndevānāṁ ca ṛṣīṇāṁ ca guruṁ kāñcanasannibham |\nbuddhibhūtaṁ trilokeśaṁ taṁ namāmi bṛhaspatim || 5 ||\n\nhimakundamṛṇālābhaṁ daityānāṁ paramaṁ gurum |\nsarvaśāstrapravaktāraṁ bhārgavaṁ praṇamāmyaham || 6 ||\n\nnīlāñjanasamābhāsaṁ raviputraṁ yamāgrajam |\nchāyāmārtaṇḍasambhūtaṁ taṁ namāmi śanaiścaram || 7 ||\n\nardhakāyaṁ mahāvīryaṁ candrādityavimardanam |\nsiṁhikāgarbhasambhūtaṁ taṁ rāhuṁ praṇamāmyaham || 8 ||\n\npalāśapuṣpasaṅkāśaṁ tārakāgrahamastakam |\nraudraṁ raudrātmakaṁ ghoraṁ taṁ ketuṁ praṇamāmyaham || 9 ||\n\niti vyāsamukhodgītaṁ yaḥ paṭhetsusamāhitaḥ |\ndivā vā yadi vā rātrau vighnaśāntirbhaviṣyati ||\n\nnaranārīnṛpāṇāṁ ca bhavedduḥsvapnanāśanam |\naiśvaryamatulaṁ teṣāmārogyaṁ puṣṭivardhanam ||\n\ngrahanakṣatrajāḥ pīḍāstaskarāgnisamudbhavāḥ |\ntāḥ sarvāḥ praśamaṁ yānti vyāso brūte na saṁśayaḥ ||',
  '{"en":"Vyasa''s hymn to the nine planets — one verse each for the Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu and Ketu — recited to remove obstacles and planetary afflictions.","te":"వ్యాస మహర్షి రచించిన నవగ్రహ స్తోత్రం — సూర్యుడు, చంద్రుడు, కుజుడు, బుధుడు, గురువు, శుక్రుడు, శని, రాహువు, కేతువులకు ఒక్కొక్క శ్లోకం. విఘ్నాలు, గ్రహ బాధలు తొలగడానికి పఠిస్తారు."}',
  250
),
(
  E'ya-devi-sarvabhuteshu', 'STOTRAM', E'Durga', E'Ya Devi Sarvabhuteshu (Devi stuti)',
  '{"te":"యా దేవీ సర్వభూతేషు","hi":"या देवी सर्वभूतेषु"}',
  E'యా దేవీ సర్వభూతేషు విష్ణుమాయేతి శబ్దితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు శక్తిరూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు మాతృరూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు బుద్ధిరూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు లక్ష్మీరూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు శాంతిరూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥\n\nయా దేవీ సర్వభూతేషు దయారూపేణ సంస్థితా ।\nనమస్తస్యై నమస్తస్యై నమస్తస్యై నమో నమః ॥',
  E'या देवी सर्वभूतेषु विष्णुमायेति शब्दिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु शक्तिरूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु मातृरूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु बुद्धिरूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु लक्ष्मीरूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु शान्तिरूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥\n\nया देवी सर्वभूतेषु दयारूपेण संस्थिता ।\nनमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः ॥',
  E'yā devī sarvabhūteṣu viṣṇumāyeti śabditā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu śaktirūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu mātṛrūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu buddhirūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu lakṣmīrūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu śāntirūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||\n\nyā devī sarvabhūteṣu dayārūpeṇa saṁsthitā |\nnamastasyai namastasyai namastasyai namo namaḥ ||',
  '{"en":"From the Devi Mahatmyam (chapter 5): salutations again and again to the Goddess who dwells in all beings as Vishnu’s power of illusion, as strength, as mother, as intelligence, as prosperity, as peace and as compassion.","te":"దేవీ మాహాత్మ్యం (5వ అధ్యాయం) నుండి: సర్వ ప్రాణులలో విష్ణుమాయగా, శక్తిగా, మాతృరూపంగా, బుద్ధిగా, లక్ష్మిగా, శాంతిగా, దయగా నెలకొని ఉన్న దేవికి మళ్లీ మళ్లీ నమస్కారం."}',
  260
),
(
  E'hanuman-chalisa', 'STOTRAM', E'Hanuman', E'Hanuman Chalisa',
  '{"te":"హనుమాన్ చాలీసా","hi":"हनुमान चालीसा"}',
  E'దోహా\nశ్రీగురు చరన సరోజ రజ నిజ మను ముకురు సుధారి ।\nబరనఉం రఘుబర బిమల జసు జో దాయకు ఫల చారి ॥\nబుద్ధిహీన తను జానికే సుమిరౌం పవన-కుమార ।\nబల బుధి బిద్యా దేహు మోహిం హరహు కలేస బికార ॥\n\nచౌపాఈ\nజయ హనుమాన జ్ఞాన గున సాగర । జయ కపీస తిహుం లోక ఉజాగర ॥\nరామ దూత అతులిత బల ధామా । అంజని-పుత్ర పవనసుత నామా ॥\nమహాబీర బిక్రమ బజరంగీ । కుమతి నివార సుమతి కే సంగీ ॥\nకంచన బరన బిరాజ సుబేసా । కానన కుండల కుంచిత కేసా ॥\n\nహాథ బజ్ర ఔ ధ్వజా బిరాజై । కాంధే మూంజ జనేఉ సాజై ॥\nసంకర సువన కేసరీనందన । తేజ ప్రతాప మహా జగ బందన ॥\nబిద్యావాన గునీ అతి చాతుర । రామ కాజ కరిబే కో ఆతుర ॥\nప్రభు చరిత్ర సునిబే కో రసియా । రామ లఖన సీతా మన బసియా ॥\n\nసూక్ష్మ రూప ధరి సియహిం దిఖావా । బికట రూప ధరి లంక జరావా ॥\nభీమ రూప ధరి అసుర సంహారే । రామచంద్ర కే కాజ సంవారే ॥\nలాయ సజీవన లఖన జియాయే । శ్రీరఘుబీర హరషి ఉర లాయే ॥\nరఘుపతి కీన్హీ బహుత బడాఈ । తుమ మమ ప్రియ భరతహి సమ భాఈ ॥\n\nసహస బదన తుమ్హరో జస గావైం । అస కహి శ్రీపతి కంఠ లగావైం ॥\nసనకాదిక బ్రహ్మాది మునీసా । నారద సారద సహిత అహీసా ॥\nజమ కుబేర దిగపాల జహాం తే । కబి కోబిద కహి సకే కహాం తే ॥\nతుమ ఉపకార సుగ్రీవహిం కీన్హా । రామ మిలాయ రాజ పద దీన్హా ॥\n\nతుమ్హరో మంత్ర బిభీషన మానా । లంకేస్వర భఏ సబ జగ జానా ॥\nజుగ సహస్ర జోజన పర భానూ । లీల్యో తాహి మధుర ఫల జానూ ॥\nప్రభు ముద్రికా మేలి ముఖ మాహీం । జలధి లాంఘి గయే అచరజ నాహీం ॥\nదుర్గమ కాజ జగత కే జేతే । సుగమ అనుగ్రహ తుమ్హరే తేతే ॥\n\nరామ దుఆరే తుమ రఖవారే । హోత న ఆజ్ఞా బిను పైసారే ॥\nసబ సుఖ లహై తుమ్హారీ సరనా । తుమ రచ్ఛక కాహూ కో డర నా ॥\nఆపన తేజ సమ్హారో ఆపై । తీనోం లోక హాంక తేం కాంపై ॥\nభూత పిసాచ నికట నహిం ఆవై । మహాబీర జబ నామ సునావై ॥\n\nనాసై రోగ హరై సబ పీరా । జపత నిరంతర హనుమత బీరా ॥\nసంకట తేం హనుమాన ఛుడావై । మన క్రమ బచన ధ్యాన జో లావై ॥\nసబ పర రామ తపస్వీ రాజా । తిన కే కాజ సకల తుమ సాజా ॥\nఔర మనోరథ జో కోఈ లావై । సోఇ అమిత జీవన ఫల పావై ॥\n\nచారోం జుగ పరతాప తుమ్హారా । హై పరసిద్ధ జగత ఉజియారా ॥\nసాధు సంత కే తుమ రఖవారే । అసుర నికందన రామ దులారే ॥\nఅష్ట సిద్ధి నౌ నిధి కే దాతా । అస బర దీన జానకీ మాతా ॥\nరామ రసాయన తుమ్హరే పాసా । సదా రహో రఘుపతి కే దాసా ॥\n\nతుమ్హరే భజన రామ కో పావై । జనమ జనమ కే దుఖ బిసరావై ॥\nఅంత కాల రఘుబర పుర జాఈ । జహాం జన్మ హరి-భక్త కహాఈ ॥\nఔర దేవతా చిత్త న ధరఈ । హనుమత సేఇ సర్బ సుఖ కరఈ ॥\nసంకట కటై మిటై సబ పీరా । జో సుమిరై హనుమత బలబీరా ॥\n\nజై జై జై హనుమాన గోసాఈం । కృపా కరహు గురుదేవ కీ నాఈం ॥\nజో సత బార పాఠ కర కోఈ । ఛూటహి బంది మహా సుఖ హోఈ ॥\nజో యహ పఢై హనుమాన చాలీసా । హోయ సిద్ధి సాఖీ గౌరీసా ॥\nతులసీదాస సదా హరి చేరా । కీజై నాథ హృదయ మహం డేరా ॥\n\nదోహా\nపవన తనయ సంకట హరన మంగళ మూరతి రూప ।\nరామ లఖన సీతా సహిత హృదయ బసహు సుర భూప ॥',
  E'दोहा\nश्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि ।\nबरनउँ रघुबर बिमल जसु जो दायकु फल चारि ॥\nबुद्धिहीन तनु जानिके सुमिरौं पवन-कुमार ।\nबल बुधि बिद्या देहु मोहिं हरहु कलेस बिकार ॥\n\nचौपाई\nजय हनुमान ज्ञान गुन सागर । जय कपीस तिहुँ लोक उजागर ॥\nराम दूत अतुलित बल धामा । अंजनि-पुत्र पवनसुत नामा ॥\nमहाबीर बिक्रम बजरंगी । कुमति निवार सुमति के संगी ॥\nकंचन बरन बिराज सुबेसा । कानन कुंडल कुंचित केसा ॥\n\nहाथ बज्र औ ध्वजा बिराजै । काँधे मूँज जनेउ साजै ॥\nसंकर सुवन केसरीनंदन । तेज प्रताप महा जग बंदन ॥\nबिद्यावान गुनी अति चातुर । राम काज करिबे को आतुर ॥\nप्रभु चरित्र सुनिबे को रसिया । राम लखन सीता मन बसिया ॥\n\nसूक्ष्म रूप धरि सियहिं दिखावा । बिकट रूप धरि लंक जरावा ॥\nभीम रूप धरि असुर सँहारे । रामचंद्र के काज सँवारे ॥\nलाय सजीवन लखन जियाये । श्रीरघुबीर हरषि उर लाये ॥\nरघुपति कीन्ही बहुत बड़ाई । तुम मम प्रिय भरतहि सम भाई ॥\n\nसहस बदन तुम्हरो जस गावैं । अस कहि श्रीपति कंठ लगावैं ॥\nसनकादिक ब्रह्मादि मुनीसा । नारद सारद सहित अहीसा ॥\nजम कुबेर दिगपाल जहाँ ते । कबि कोबिद कहि सके कहाँ ते ॥\nतुम उपकार सुग्रीवहिं कीन्हा । राम मिलाय राज पद दीन्हा ॥\n\nतुम्हरो मंत्र बिभीषन माना । लंकेस्वर भए सब जग जाना ॥\nजुग सहस्र जोजन पर भानू । लील्यो ताहि मधुर फल जानू ॥\nप्रभु मुद्रिका मेलि मुख माहीं । जलधि लाँघि गये अचरज नाहीं ॥\nदुर्गम काज जगत के जेते । सुगम अनुग्रह तुम्हरे तेते ॥\n\nराम दुआरे तुम रखवारे । होत न आज्ञा बिनु पैसारे ॥\nसब सुख लहै तुम्हारी सरना । तुम रच्छक काहू को डर ना ॥\nआपन तेज सम्हारो आपै । तीनों लोक हाँक तें काँपै ॥\nभूत पिसाच निकट नहिं आवै । महाबीर जब नाम सुनावै ॥\n\nनासै रोग हरै सब पीरा । जपत निरंतर हनुमत बीरा ॥\nसंकट तें हनुमान छुड़ावै । मन क्रम बचन ध्यान जो लावै ॥\nसब पर राम तपस्वी राजा । तिन के काज सकल तुम साजा ॥\nऔर मनोरथ जो कोई लावै । सोइ अमित जीवन फल पावै ॥\n\nचारों जुग परताप तुम्हारा । है परसिद्ध जगत उजियारा ॥\nसाधु संत के तुम रखवारे । असुर निकंदन राम दुलारे ॥\nअष्ट सिद्धि नौ निधि के दाता । अस बर दीन जानकी माता ॥\nराम रसायन तुम्हरे पासा । सदा रहो रघुपति के दासा ॥\n\nतुम्हरे भजन राम को पावै । जनम जनम के दुख बिसरावै ॥\nअंत काल रघुबर पुर जाई । जहाँ जन्म हरि-भक्त कहाई ॥\nऔर देवता चित्त न धरई । हनुमत सेइ सर्ब सुख करई ॥\nसंकट कटै मिटै सब पीरा । जो सुमिरै हनुमत बलबीरा ॥\n\nजै जै जै हनुमान गोसाईं । कृपा करहु गुरुदेव की नाईं ॥\nजो सत बार पाठ कर कोई । छूटहि बंदि महा सुख होई ॥\nजो यह पढ़ै हनुमान चालीसा । होय सिद्धि साखी गौरीसा ॥\nतुलसीदास सदा हरि चेरा । कीजै नाथ हृदय महँ डेरा ॥\n\nदोहा\nपवन तनय संकट हरन मंगल मूरति रूप ।\nराम लखन सीता सहित हृदय बसहु सुर भूप ॥',
  E'dohā\nśrīguru caran saroj raj nij manu mukuru sudhāri |\nbaranauṁ raghubar bimal jasu jo dāyaku phal cāri ||\nbuddhihīn tanu jānike sumirauṁ pavan-kumār |\nbal budhi bidyā dehu mohiṁ harahu kales bikār ||\n\ncaupāī\njay hanumān jñān gun sāgar | jay kapīs tihuṁ lok ujāgar ||\nrām dūt atulit bal dhāmā | aṁjani-putra pavanasut nāmā ||\nmahābīr bikram bajaraṁgī | kumati nivār sumati ke saṁgī ||\nkaṁcan baran birāj subesā | kānan kuṁḍal kuṁcit kesā ||\n\nhāth bajra au dhvajā birājai | kāṁdhe mūṁj janeu sājai ||\nsaṁkar suvan kesarīnaṁdan | tej pratāp mahā jag baṁdan ||\nbidyāvān gunī ati cātur | rām kāj karibe ko ātur ||\nprabhu caritra sunibe ko rasiyā | rām lakhan sītā man basiyā ||\n\nsūkṣma rūp dhari siyahiṁ dikhāvā | bikaṭ rūp dhari laṁk jarāvā ||\nbhīm rūp dhari asur saṁhāre | rāmacaṁdra ke kāj saṁvāre ||\nlāy sajīvan lakhan jiyāye | śrīraghubīr haraṣi ur lāye ||\nraghupati kīnhī bahut baṛāī | tum mam priya bharatahi sam bhāī ||\n\nsahas badan tumharo jas gāvaiṁ | as kahi śrīpati kaṁṭh lagāvaiṁ ||\nsanakādik brahmādi munīsā | nārad sārad sahit ahīsā ||\njam kuber digapāl jahāṁ te | kabi kobid kahi sake kahāṁ te ||\ntum upakār sugrīvahiṁ kīnhā | rām milāy rāj pad dīnhā ||\n\ntumharo maṁtra bibhīṣan mānā | laṁkesvar bhae sab jag jānā ||\njug sahasra jojan par bhānū | līlyo tāhi madhur phal jānū ||\nprabhu mudrikā meli mukh māhīṁ | jaladhi lāṁghi gaye acaraj nāhīṁ ||\ndurgam kāj jagat ke jete | sugam anugrah tumhare tete ||\n\nrām duāre tum rakhavāre | hot na ājñā binu paisāre ||\nsab sukh lahai tumhārī saranā | tum racchak kāhū ko ḍar nā ||\nāpan tej samhāro āpai | tīnoṁ lok hāṁk teṁ kāṁpai ||\nbhūt pisāc nikaṭ nahiṁ āvai | mahābīr jab nām sunāvai ||\n\nnāsai rog harai sab pīrā | japat niraṁtar hanumat bīrā ||\nsaṁkaṭ teṁ hanumān chuṛāvai | man kram bacan dhyān jo lāvai ||\nsab par rām tapasvī rājā | tin ke kāj sakal tum sājā ||\naur manorath jo koī lāvai | soi amit jīvan phal pāvai ||\n\ncāroṁ jug paratāp tumhārā | hai parasiddha jagat ujiyārā ||\nsādhu saṁt ke tum rakhavāre | asur nikaṁdan rām dulāre ||\naṣṭa siddhi nau nidhi ke dātā | as bar dīn jānakī mātā ||\nrām rasāyan tumhare pāsā | sadā raho raghupati ke dāsā ||\n\ntumhare bhajan rām ko pāvai | janam janam ke dukh bisarāvai ||\naṁt kāl raghubar pur jāī | jahāṁ janma hari-bhakta kahāī ||\naur devatā citta na dharaī | hanumat sei sarba sukh karaī ||\nsaṁkaṭ kaṭai miṭai sab pīrā | jo sumirai hanumat balabīrā ||\n\njai jai jai hanumān gosāīṁ | kṛpā karahu gurudev kī nāīṁ ||\njo sat bār pāṭh kar koī | chūṭahi baṁdi mahā sukh hoī ||\njo yah paṛhai hanumān cālīsā | hoy siddhi sākhī gaurīsā ||\ntulasīdās sadā hari cerā | kījai nāth hṛday mahaṁ ḍerā ||\n\ndohā\npavan tanay saṁkaṭ haran maṁgal mūrati rūp |\nrām lakhan sītā sahit hṛday basahu sur bhūp ||',
  '{"en":"Goswami Tulsidas''s forty verses (in Awadhi) praising Hanuman — his strength, wisdom and service to Sri Rama — and asking for his protection from troubles and fear.","te":"గోస్వామి తులసీదాసు (అవధీ భాషలో) రచించిన నలభై చౌపాయీలు — హనుమంతుని బలం, బుద్ధి, శ్రీరామ సేవను కీర్తిస్తూ కష్టాలు, భయాల నుండి రక్షణ కోరుతుంది."}',
  270
),
(
  E'om-namo-bhagavate-vasudevaya', 'MOOLA_MANTRA', E'Vishnu', E'Om Namo Bhagavate Vasudevaya',
  '{"te":"ఓం నమో భగవతే వాసుదేవాయ","hi":"ॐ नमो भगवते वासुदेवाय"}',
  E'ఓం నమో భగవతే వాసుదేవాయ ॥',
  E'ॐ नमो भगवते वासुदेवाय ॥',
  E'oṁ namo bhagavate vāsudevāya ||',
  '{"en":"The twelve-syllable mantra of Vishnu and Krishna: salutations to the Lord Vasudeva.","te":"విష్ణువు, శ్రీకృష్ణుల ద్వాదశాక్షరీ మంత్రం: భగవంతుడైన వాసుదేవునికి నమస్కారం."}',
  210
),
(
  E'om-shreem-mahalakshmyai-namah', 'MOOLA_MANTRA', E'Lakshmi', E'Om Shreem Mahalakshmyai Namah',
  '{"te":"ఓం శ్రీం మహాలక్ష్మ్యై నమః","hi":"ॐ श्रीं महालक्ष्म्यै नमः"}',
  E'ఓం శ్రీం మహాలక్ష్మ్యై నమః ॥',
  E'ॐ श्रीं महालक्ष्म्यै नमः ॥',
  E'oṁ śrīṁ mahālakṣmyai namaḥ ||',
  '{"en":"Mantra of Goddess Mahalakshmi with the seed syllable ''Shreem'', chanted for prosperity.","te":"''శ్రీం'' బీజాక్షరంతో మహాలక్ష్మీ మంత్రం — సంపద, శ్రేయస్సు కోసం జపిస్తారు."}',
  220
),
(
  E'om-aim-saraswatyai-namah', 'MOOLA_MANTRA', E'Saraswati', E'Om Aim Saraswatyai Namah',
  '{"te":"ఓం ఐం సరస్వత్యై నమః","hi":"ॐ ऐं सरस्वत्यै नमः"}',
  E'ఓం ఐం సరస్వత్యై నమః ॥',
  E'ॐ ऐं सरस्वत्यै नमः ॥',
  E'oṁ aiṁ sarasvatyai namaḥ ||',
  '{"en":"Mantra of Goddess Saraswati with the seed syllable ''Aim'', chanted by students and before learning.","te":"''ఐం'' బీజాక్షరంతో సరస్వతీ మంత్రం — విద్యార్థులు, చదువు ప్రారంభంలో జపిస్తారు."}',
  230
),
(
  E'om-dum-durgayai-namah', 'MOOLA_MANTRA', E'Durga', E'Om Dum Durgayai Namah',
  '{"te":"ఓం దుం దుర్గాయై నమః","hi":"ॐ दुं दुर्गायै नमः"}',
  E'ఓం దుం దుర్గాయై నమః ॥',
  E'ॐ दुं दुर्गायै नमः ॥',
  E'oṁ duṁ durgāyai namaḥ ||',
  '{"en":"Mantra of Goddess Durga with the seed syllable ''Dum'', chanted for protection.","te":"''దుం'' బీజాక్షరంతో దుర్గా మంత్రం — రక్షణ కోసం జపిస్తారు."}',
  240
),
(
  E'om-shri-hanumate-namah', 'MOOLA_MANTRA', E'Hanuman', E'Om Shri Hanumate Namah',
  '{"te":"ఓం శ్రీ హనుమతే నమః","hi":"ॐ श्री हनुमते नमः"}',
  E'ఓం శ్రీ హనుమతే నమః ॥',
  E'ॐ श्री हनुमते नमः ॥',
  E'oṁ śrī hanumate namaḥ ||',
  '{"en":"Salutations to Sri Hanuman — chanted for courage and protection.","te":"శ్రీ హనుమంతునికి నమస్కారం — ధైర్యం, రక్షణ కోసం జపిస్తారు."}',
  250
),
(
  E'sri-rama-jaya-rama', 'MOOLA_MANTRA', E'Rama', E'Sri Rama Jaya Rama Jaya Jaya Rama',
  '{"te":"శ్రీరామ జయ రామ జయ జయ రామ","hi":"श्रीराम जय राम जय जय राम"}',
  E'శ్రీరామ జయ రామ జయ జయ రామ ॥',
  E'श्रीराम जय राम जय जय राम ॥',
  E'śrīrāma jaya rāma jaya jaya rāma ||',
  '{"en":"The thirteen-syllable Rama mantra: victory to Sri Rama.","te":"త్రయోదశాక్షరీ శ్రీరామ మంత్రం: శ్రీరామునికి జయం."}',
  260
),
(
  E'hare-rama-hare-krishna', 'MOOLA_MANTRA', E'Krishna', E'Hare Rama Hare Krishna (Maha mantra)',
  '{"te":"హరే రామ హరే కృష్ణ","hi":"हरे राम हरे कृष्ण"}',
  E'హరే రామ హరే రామ రామ రామ హరే హరే ।\nహరే కృష్ణ హరే కృష్ణ కృష్ణ కృష్ణ హరే హరే ॥',
  E'हरे राम हरे राम राम राम हरे हरे ।\nहरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे ॥',
  E'hare rāma hare rāma rāma rāma hare hare |\nhare kṛṣṇa hare kṛṣṇa kṛṣṇa kṛṣṇa hare hare ||',
  '{"en":"The Maha Mantra of the Kali-santarana Upanishad, chanted or sung with the names of Rama and Krishna.","te":"కలిసంతరణ ఉపనిషత్తులోని మహామంత్రం — రామ కృష్ణ నామాలతో జపించడం లేదా భజన చేయడం."}',
  270
),
(
  E'om-namo-venkatesaya', 'MOOLA_MANTRA', E'Venkateswara', E'Om Namo Venkatesaya',
  '{"te":"ఓం నమో వేంకటేశాయ","hi":"ॐ नमो वेङ्कटेशाय"}',
  E'ఓం నమో వేంకటేశాయ ॥',
  E'ॐ नमो वेङ्कटेशाय ॥',
  E'oṁ namo veṅkaṭeśāya ||',
  '{"en":"Salutations to Lord Venkateswara of Tirumala.","te":"తిరుమల శ్రీ వేంకటేశ్వర స్వామికి నమస్కారం."}',
  280
),
(
  E'om-saravanabhavaya-namah', 'MOOLA_MANTRA', E'Subrahmanya', E'Om Saravanabhavaya Namah',
  '{"te":"ఓం శరవణభవాయ నమః","hi":"ॐ शरवणभवाय नमः"}',
  E'ఓం శరవణభవాయ నమః ॥',
  E'ॐ शरवणभवाय नमः ॥',
  E'oṁ śaravaṇabhavāya namaḥ ||',
  '{"en":"The six-syllable mantra of Lord Subrahmanya, born in the Saravana reed pond.","te":"శరవణ పొయ్యిలో జన్మించిన సుబ్రహ్మణ్య స్వామి షడక్షరీ మంత్రం."}',
  290
),
(
  E'swamiye-sharanam-ayyappa', 'MOOLA_MANTRA', E'Ayyappa', E'Swamiye Sharanam Ayyappa',
  '{"te":"స్వామియే శరణం అయ్యప్పా","hi":"स्वामिये शरणम् अय्यप्पा"}',
  E'స్వామియే శరణమ్ అయ్యప్పా ॥',
  E'स्वामिये शरणम् अय्यप्पा ॥',
  E'svāmiye śaraṇam ayyappā ||',
  '{"en":"The chant of Ayyappa devotees, especially during the mandala deeksha: Lord, you are my refuge.","te":"అయ్యప్ప భక్తులు, ముఖ్యంగా మండల దీక్షలో, జపించే శరణు ఘోష: స్వామీ, నీవే శరణు."}',
  300
),
(
  E'surya-beeja-mantra', 'MOOLA_MANTRA', E'Surya', E'Om Hraam Hreem Hraum Sah Suryaya Namah',
  '{"te":"సూర్య బీజ మంత్రం","hi":"सूर्य बीज मन्त्र"}',
  E'ఓం హ్రాం హ్రీం హ్రౌం సః సూర్యాయ నమః ॥',
  E'ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः ॥',
  E'oṁ hrāṁ hrīṁ hrauṁ saḥ sūryāya namaḥ ||',
  '{"en":"Seed-syllable mantra of the Sun god, chanted at sunrise and on Sundays.","te":"బీజాక్షరాలతో సూర్య మంత్రం — సూర్యోదయ సమయంలో, ఆదివారాల్లో జపిస్తారు."}',
  310
),
(
  E'vinayaka-chavithi-katha', 'KATHA', E'Ganesha', E'Vinayaka Chavithi Katha',
  '{"te":"వినాయక చవితి కథ","hi":"विनायक चतुर्थी कथा"}',
  E'పూర్వం గజాసురుడు అనే రాక్షసుడు తపస్సు చేసి, పరమశివుణ్ణి తన ఉదరంలోనే నివసించమని వరం కోరాడు. శివుడు అలాగే ఉండిపోగా, శ్రీమహావిష్ణువు గంగిరెద్దులాట వాని వేషంలో వెళ్లి శివుణ్ణి విడిపించాడు. గజాసురుడు తన శిరస్సు లోకమంతా పూజింపబడాలని కోరగా శివుడు అనుగ్రహించాడు.\n\nఒకనాడు పార్వతీదేవి స్నానానికి వెళ్తూ, నలుగుపిండితో ఒక బాలుని రూపం చేసి ప్రాణం పోసి, ఎవరినీ లోపలికి రానివ్వవద్దని వాకిట కాపలా ఉంచింది. ఇంటికి వచ్చిన శివుణ్ణి ఆ బాలుడు గుర్తించక అడ్డగించాడు. కోపంతో శివుడు ఆ బాలుని శిరస్సును ఖండించాడు. పార్వతీదేవి దుఃఖం చూసి, శివుడు గజాసురుని శిరస్సును ఆ బాలునికి అతికించి ప్రాణం పోశాడు. అతడే గజాననుడు.\n\nతరువాత గణాధిపత్యం కోసం కుమారస్వామి, గజాననుడు పోటీ పడ్డారు — ముందుగా అన్ని పుణ్యనదులలో స్నానం చేసి వచ్చినవారికే ఆ పదవి. గజాననుడు తల్లిదండ్రుల సలహాతో నారాయణ మంత్రం జపిస్తూ వారికి ప్రదక్షిణం చేశాడు. ప్రతి నదిలోనూ కుమారస్వామికి గజాననుడే ముందుగా కనిపించాడు. అలా భాద్రపద శుద్ధ చవితి నాడు ఆయన విఘ్నేశ్వరుడు, గణాధిపతి అయ్యాడు.\n\nఆ రోజు భక్తులు ఇచ్చిన కుడుములు, ఉండ్రాళ్లు తృప్తిగా ఆరగించి, సాయంత్రం మూషిక వాహనంపై వస్తుండగా పాము అడ్డు రావడంతో ఎలుక బెదిరింది. గణపతి కిందపడి ఉదరం పగిలి ఉండ్రాళ్లు బయటపడ్డాయి. ఆయన వాటిని తిరిగి ఉదరంలో పెట్టి పామునే నడుముకు కట్టుకున్నాడు. అది చూసి చంద్రుడు నవ్వాడు. దానికి పార్వతీదేవి కోపించి — "ఈ చవితి నాడు చంద్రుణ్ణి చూసినవారు నీలాపనిందలు పొందుతారు" అని శపించింది.\n\nద్వాపరయుగంలో శ్రీకృష్ణుడు ఈ చవితి నాడు పాలలో చంద్రుని ప్రతిబింబం చూశాడు. కొద్ది రోజుల్లోనే సత్రాజిత్తు యొక్క శమంతకమణిని దొంగిలించాడనే నింద ఆయనపై పడింది. సత్రాజిత్తు సోదరుడు ప్రసేనుడు ఆ మణి ధరించి వేటకు వెళ్లి సింహం చేతిలో మరణించాడు; ఆ సింహాన్ని జాంబవంతుడు చంపి మణిని తీసుకువెళ్లాడు. శ్రీకృష్ణుడు అడవిలో వెతికి, జాంబవంతునితో ఇరవై ఎనిమిది రోజులు యుద్ధం చేశాడు. చివరకు జాంబవంతుడు ఆయనను శ్రీరామునిగా గుర్తించి, మణితో పాటు తన కుమార్తె జాంబవతిని ఇచ్చాడు. శ్రీకృష్ణుడు మణిని సత్రాజిత్తుకు తిరిగి ఇచ్చి నిందను పోగొట్టుకున్నాడు; సత్రాజిత్తు సత్యభామను ఇచ్చి వివాహం చేశాడు.\n\nఅప్పుడు దేవతలు, మునులు అడుగగా — "భాద్రపద శుద్ధ చవితి నాడు వినాయకుణ్ణి పూజించి, ఈ శమంతకమణి కథను విని, అక్షతలు శిరస్సుపై వేసుకునేవారికి చంద్రదర్శనం జరిగినా నీలాపనిందలు అంటవు" అని అనుగ్రహం లభించింది. అందుకే వినాయక పూజ తర్వాత కుటుంబమంతా కూర్చుని ఈ కథ విని, అక్షతలు తలపై వేసుకుంటారు.',
  null,
  E'Long ago the demon Gajasura, pleased by his penance, asked Lord Shiva to live inside his body. Shiva granted it, and Lord Vishnu, disguised as a performer with a dancing bull, freed him. Gajasura''s last wish was that his head be honoured by all the worlds, and Shiva agreed.\n\nOne day, before her bath, Goddess Parvati shaped a boy from turmeric paste, gave him life, and set him at the door with orders to let no one in. When Shiva came home the boy, not knowing him, blocked his way. In anger Shiva struck off the boy''s head. Seeing Parvati''s grief, Shiva placed Gajasura''s head on the boy and brought him back to life. He became Gajanana, the elephant-faced one.\n\nLater Kumaraswamy and Gajanana competed to lead Shiva''s ganas: whoever first bathed in every holy river would win. Advised by his parents, Gajanana chanted the Narayana mantra and walked around them. At every river Kumaraswamy found that Gajanana had arrived before him. So, on Bhadrapada Shukla Chaturthi, Gajanana became Vighneshwara, lord of the ganas.\n\nThat evening, full of the sweets his devotees had offered, he was riding home on his mouse when a snake frightened it. Ganesha fell, his belly burst and the sweets spilled out. He put them back and tied his belly with the snake. The Moon saw this and laughed. Angered, Parvati declared: "Whoever sees the Moon on this Chaturthi will suffer false blame."\n\nIn the Dwapara age Lord Krishna saw the Moon''s reflection in milk on this day. Soon he was accused of stealing Satrajit''s Syamantaka jewel. In fact Satrajit''s brother Prasena had worn it while hunting and was killed by a lion, and the bear-king Jambavan killed the lion and took the jewel. Krishna searched the forest and fought Jambavan for twenty-eight days. At last Jambavan recognised him as Sri Rama and gave him the jewel and his daughter Jambavati in marriage. Krishna returned the jewel to Satrajit and cleared his name, and Satrajit gave him his daughter Satyabhama in marriage.\n\nThe gods and sages then asked how others could be freed from this curse. The blessing was given: whoever worships Vinayaka on Bhadrapada Shukla Chaturthi, hears this Syamantaka story and places the blessed akshatas on their head will not suffer false blame, even if they see the Moon. That is why, after the Vinayaka puja, the family sits together to hear this katha.',
  '{"en":"A short retelling written for Yagnika. For the full traditional katha during a vratam, follow your Pandit’s book.","te":"యజ్ఞిక కోసం సంక్షిప్తంగా రాసిన కథ. వ్రతం చేసేటప్పుడు పూర్తి సంప్రదాయ కథ కోసం మీ పురోహితుల పుస్తకాన్ని అనుసరించండి.","hi":"यज्ञिका के लिए संक्षेप में लिखी गई कथा। व्रत के समय पूरी पारम्परिक कथा के लिए अपने पंडित जी की पुस्तक का पालन करें।"}',
  210
),
(
  E'satyanarayana-vratha-katha', 'KATHA', E'Satyanarayana', E'Sri Satyanarayana Vratha Katha',
  '{"te":"శ్రీ సత్యనారాయణ వ్రత కథ","hi":"श्री सत्यनारायण व्रत कथा"}',
  E'మొదటి అధ్యాయం: కలియుగంలో ప్రజల కష్టాలు చూసిన నారద మహర్షి, సులభంగా అందరికీ మేలు చేసే మార్గం చెప్పమని శ్రీమహావిష్ణువును అడిగాడు. స్వామి సత్యనారాయణ వ్రతాన్ని ఉపదేశించాడు — పౌర్ణమి, ఏకాదశి, సంక్రాంతి లేదా ఏ శుభదినమైనా, కుటుంబంతో, బంధుమిత్రులతో కలసి భక్తితో స్వామిని పూజించి, గోధుమ రవ్వ (లేదా బియ్యపు రవ్వ), అరటిపండ్లు, నెయ్యి, పాలు, చక్కెర కలిపి సపాదం (ఒకటింపావు) కొలతలో ప్రసాదం నివేదించి, కథ విని, ప్రసాదాన్ని అందరికీ పంచాలి.\n\nరెండవ అధ్యాయం: కాశీలో ఒక పేద బ్రాహ్మణునికి స్వామి వృద్ధ బ్రాహ్మణ రూపంలో కనిపించి ఈ వ్రతాన్ని చెప్పాడు. అతను వ్రతం చేసి సంపన్నుడయ్యాడు. అతని ఇంట్లో వ్రతం చూసిన ఒక కట్టెలు అమ్మే వ్యక్తి కూడా భక్తితో వ్రతం చేసి సుఖపడ్డాడు.\n\nమూడవ అధ్యాయం: ఉల్కాముఖుడనే రాజు నదీ తీరాన వ్రతం చేస్తుండగా, సాధువు అనే వర్తకుడు చూసి, సంతానం కలిగితే వ్రతం చేస్తానని మొక్కుకున్నాడు. కళావతి అనే కుమార్తె పుట్టింది, కానీ అతను వ్రతాన్ని వాయిదా వేశాడు. ఆమె వివాహంలోనూ మొక్కు మరచిపోయాడు. తరువాత వ్యాపారానికి వెళ్లిన సాధువు, అతని అల్లుడు దొంగతనం నిందతో చెరసాల పాలయ్యారు; ఇంట్లో భార్య లీలావతి, కళావతి దారిద్ర్యంతో బాధపడ్డారు.\n\nనాల్గవ అధ్యాయం: కళావతి ఒక ఇంట్లో జరుగుతున్న వ్రతాన్ని చూసి, తల్లితో కలసి భక్తితో వ్రతం చేసింది. స్వామి అనుగ్రహంతో రాజు వర్తకులను విడిచిపెట్టాడు. తిరిగి వస్తుండగా స్వామి సన్యాసి రూపంలో పడవలో ఏముందని అడిగితే, సాధువు "ఆకులు, తీగలే" అని అబద్ధం చెప్పాడు — సంపదంతా నిజంగానే ఆకులుగా మారింది. పశ్చాత్తాపపడి క్షమించమని వేడుకోగా స్వామి మళ్లీ అనుగ్రహించాడు. ఇల్లు చేరేసరికి, భర్త వచ్చాడన్న ఆతురతలో కళావతి ప్రసాదం స్వీకరించకుండానే పరుగెత్తింది; పడవ భర్తతో సహా నీట మునిగింది. తన తప్పు తెలుసుకుని తిరిగి వెళ్లి ప్రసాదం స్వీకరించగానే భర్త క్షేమంగా తిరిగి వచ్చాడు. అప్పటి నుండి ఆ కుటుంబం నియమంగా వ్రతం చేసింది.\n\nఐదవ అధ్యాయం: తుంగధ్వజుడనే రాజు గొల్లలు భక్తితో ఇచ్చిన ప్రసాదాన్ని తిరస్కరించి, సంపదను, సంతానాన్ని కోల్పోయాడు. తప్పు తెలుసుకుని వారితో కలసి వ్రతం చేసి ప్రసాదం స్వీకరించగానే అన్నీ తిరిగి పొందాడు.\n\nనీతి: మొక్కుకున్న వ్రతాన్ని వాయిదా వేయకూడదు, సత్యమే పలకాలి, భగవంతుని ప్రసాదాన్ని ఎప్పుడూ నిర్లక్ష్యం చేయకూడదు.',
  null,
  E'Chapter 1: Seeing people suffer in the Kali age, Narada asked Lord Vishnu for a simple way to bring them relief. The Lord taught the Satyanarayana vratam: on a full moon, Ekadashi, Sankranti or any auspicious day, with family and friends, worship the Lord with devotion; offer prasadam made of wheat rava (or rice rava), banana, ghee, milk and sugar in one-and-a-quarter measure; hear the story; and share the prasadam with everyone.\n\nChapter 2: The Lord appeared as an old Brahmin to a poor Brahmin of Kashi and taught him the vratam; he performed it and became prosperous. A woodcutter who saw it in his house performed it with devotion too, and was blessed.\n\nChapter 3: A merchant named Sadhu saw King Ulkamukha performing the vratam on a river bank and vowed to do it if he were blessed with a child. A daughter, Kalavati, was born — but he put the vratam off, and forgot it again at her wedding. Later, on a trading journey, he and his son-in-law were falsely accused of theft and imprisoned, while his wife Leelavati and Kalavati fell into poverty at home.\n\nChapter 4: Kalavati saw the vratam being performed in a house, and she and her mother performed it with devotion. By the Lord''s grace the king released the merchants. On the way home the Lord, as an ascetic, asked what was in their boat; the merchant lied, "only leaves and creepers" — and his wealth truly turned into leaves. When he repented and begged forgiveness, the Lord restored it. As they reached home, Kalavati, in her eagerness to meet her husband, ran out without taking the prasadam, and the boat sank with him. Realising her mistake, she went back and took the prasadam, and her husband returned safely. From then on the family performed the vratam faithfully.\n\nChapter 5: King Tungadhwaja scorned the prasadam offered by cowherds and lost his wealth and his sons. Realising his fault, he performed the vratam with them, accepted the prasadam, and regained everything.\n\nThe lesson: never postpone a vow, always speak the truth, and never neglect the Lord''s prasadam.',
  '{"en":"A short retelling written for Yagnika. For the full traditional katha during a vratam, follow your Pandit’s book.","te":"యజ్ఞిక కోసం సంక్షిప్తంగా రాసిన కథ. వ్రతం చేసేటప్పుడు పూర్తి సంప్రదాయ కథ కోసం మీ పురోహితుల పుస్తకాన్ని అనుసరించండి.","hi":"यज्ञिका के लिए संक्षेप में लिखी गई कथा। व्रत के समय पूरी पारम्परिक कथा के लिए अपने पंडित जी की पुस्तक का पालन करें।"}',
  220
),
(
  E'varalakshmi-vratha-katha', 'KATHA', E'Lakshmi', E'Varalakshmi Vratha Katha',
  '{"te":"వరలక్ష్మీ వ్రత కథ","hi":"वरलक्ष्मी व्रत कथा"}',
  E'ఒకసారి కైలాసంలో పార్వతీదేవి, స్త్రీలకు సర్వ సౌభాగ్యాలు, సుఖసంతోషాలు కలిగించే వ్రతం ఏదని పరమశివుని అడిగింది. శివుడు వరలక్ష్మీ వ్రతాన్ని గురించి ఈ కథ చెప్పాడు.\n\nమగధ దేశంలోని కుండిన నగరంలో చారుమతి అనే గుణవంతురాలు ఉండేది. భర్తను, అత్తమామలను భక్తితో సేవిస్తూ, ఇంటి పనులు శ్రద్ధగా చేసేది. ఆమె సద్గుణాలకు మెచ్చిన శ్రీ మహాలక్ష్మి ఒకనాడు కలలో కనిపించి — "శ్రావణ మాసంలో పౌర్ణమికి ముందు వచ్చే శుక్రవారం నాడు నన్ను వరలక్ష్మిగా పూజించు; నీ కోరికలన్నీ తీరుస్తాను" అని చెప్పింది.\n\nచారుమతి ఆ కలను కుటుంబానికి, ఊరిలోని స్త్రీలకు చెప్పింది. ఆ శుక్రవారం అందరూ తలస్నానం చేసి, కలశాన్ని స్థాపించి, అమ్మవారిని ఆవాహన చేసి, తొమ్మిది పోగుల తోరానికి పూజ చేసి కుడిచేతికి కట్టుకున్నారు. పిండివంటలు నివేదించి భక్తితో ప్రదక్షిణలు చేశారు. మొదటి ప్రదక్షిణకు కాళ్లకు అందెలు, రెండవ ప్రదక్షిణకు చేతులకు కంకణాలు, మూడవ ప్రదక్షిణకు సర్వాభరణాలు వారిని అలంకరించాయి. వారి ఇళ్లు ధనధాన్యాలతో నిండిపోయాయి.\n\nఅప్పటి నుండి స్త్రీలు శ్రావణ మాసంలో పౌర్ణమికి ముందు శుక్రవారం (వీలుకాకపోతే శ్రావణంలోని మరో శుక్రవారం) వరలక్ష్మీ వ్రతం చేసి, ముత్తైదువులకు వాయనాలు ఇచ్చి, ఈ కథ విని అక్షతలు తలపై వేసుకుంటారు.',
  null,
  E'Once, on Mount Kailasa, Goddess Parvati asked Lord Shiva which vratam brings women every blessing, happiness and prosperity. Shiva told her this story of the Varalakshmi vratam.\n\nIn the town of Kundina in the Magadha country lived a virtuous woman named Charumati. She served her husband and his parents with devotion and ran her home with care. Pleased with her goodness, Goddess Mahalakshmi appeared to her in a dream and said: "On the Friday before the full moon of Shravana, worship me as Varalakshmi, and I will fulfil all your wishes."\n\nCharumati told her family and the women of the town about the dream. On that Friday they all bathed, set up the kalasham, invoked the Goddess, worshipped a sacred thread of nine strands and tied it on the right wrist. They offered sweets and walked around the Goddess in devotion. At the first round anklets appeared on their feet, at the second bangles on their wrists, and at the third they were adorned with every ornament. Their homes filled with wealth and grain.\n\nSince then, women perform the Varalakshmi vratam on the Friday before Shravana Purnima (or on another Friday of Shravana if that is not possible), give vayanam to married women, hear this story and place the blessed akshatas on their heads.',
  '{"en":"A short retelling written for Yagnika. For the full traditional katha during a vratam, follow your Pandit’s book.","te":"యజ్ఞిక కోసం సంక్షిప్తంగా రాసిన కథ. వ్రతం చేసేటప్పుడు పూర్తి సంప్రదాయ కథ కోసం మీ పురోహితుల పుస్తకాన్ని అనుసరించండి.","hi":"यज्ञिका के लिए संक्षेप में लिखी गई कथा। व्रत के समय पूरी पारम्परिक कथा के लिए अपने पंडित जी की पुस्तक का पालन करें।"}',
  230
)
on conflict (slug) do nothing;
