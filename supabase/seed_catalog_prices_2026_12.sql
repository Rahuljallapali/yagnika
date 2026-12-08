-- =====================================================================================
-- Client price & timing list (Dec 2026) + 5 additional poojas
--
-- Safe to run more than once. Run AFTER seed_catalog_poojas.sql and seed_catalog_samagri.sql.
-- Hosted project: paste into the Supabase SQL Editor and Run (no demo data in here).
-- NOTE: this sets dakshina and duration for the poojas below — any price edited in Admin for
-- these poojas is overwritten. Poojas not in the client's list keep their current values:
--   kalyanam, pitru-tarpanam, nootana-vastra-alankaram, linga-aaradhana, and the dakshina of
--   anjaneya-swamy-abhishekam (the list gave only its duration).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. Dakshina (₹) and duration (minutes) from the client's list
-- -------------------------------------------------------------------------------------
update public.poojas p
   set base_dakshina        = coalesce(v.dakshina, p.base_dakshina),
       duration_minutes     = v.minutes,
       duration_max_minutes = v.max_minutes,
       price_varies         = v.varies
  from (values
    ('ganapathi-pooja',               1250,  45, null::integer, false),
    ('lakshmi-devi-pooja',            1500,  60, null, false),
    ('durga-pooja',                   1500,  60, null, false),
    ('kedareswara-vratham',           2100,  45, null, false),
    ('satyanarayana-puja',            2500,  90, null, false),
    ('uma-maheshwara-vratham',        2500,  90, null, false),
    ('varalakshmi-vratham',           2100,  60, null, false),
    ('aksharabhyasam',                1500,  45, null, false),
    ('annaprasana',                   1500,  45, null, false),
    ('anjaneya-swamy-abhishekam',     null,  60, null, false),   -- price not given: keep current
    ('upanayanam',                    6000, 120, null, false),
    ('guru-pooja',                    1250,  45, null, false),
    ('griha-pravesh',                15000, 300, null, false),
    ('homam',                         5000,  90, null, false),
    ('chandi-homam',                 21000, 300, null, false),
    ('srinivasa-kalyanam',           21000, 150, null, false),
    ('vivaham',                      15000, 150, null, false),
    ('parvathi-parameswara-kalyanam',21000, 180, null, false),
    ('nakshatra-shanti',              2500,  60, null, false),
    ('navagraha-shanti',              2500,  90, null, false),
    ('namakaranam',                   1500,  45, null, false),
    ('nischitartham',                 3000,  60, null, false),
    ('punyahavachanam',               2500,  90, null, false),
    ('abhishekam',                    1500,  60, null, false),
    ('rudrabhishekam',                2100,  60, null, false),
    ('rudra-homam',                   5000,  90, null, false),
    ('maha-nyasa-rudrabhishekam',     5000, 150, null, false),
    ('business-inauguration-pooja',   2100,  60, null, false),
    ('shankusthapana',                2500,  60, null, false),
    ('ganapati-homam',                5000,  90, null, false),
    ('sudarshana-homam',              5000,  90, null, false),
    ('durga-navaratri',              15000,  60, null, false),   -- 1 hour each day of the Navaratri
    ('swayampakam',                   1100,  60, null, false),
    ('pinda-pradanam',                6000,  60, null, false),
    ('samvatsarikam',                 2500,  60, null, false)
  ) as v(slug, dakshina, minutes, max_minutes, varies)
 where p.slug = v.slug;

-- -------------------------------------------------------------------------------------
-- 2. Five more poojas from the client's list
-- -------------------------------------------------------------------------------------
insert into public.poojas (slug, name, name_sanskrit, category_id, deity, occasions, short_description,
                           description, significance, duration_minutes, duration_max_minutes, price_varies,
                           base_dakshina, samagri_kit_price, is_active, sort_order, translations)
select v.slug, v.name, v.name_sanskrit, c.id, v.deity, v.occasions, v.short_description,
       v.description, v.significance, v.duration, v.duration_max, v.varies, v.dakshina, 0,
       true, v.sort_order, v.tr::jsonb
from (values

  ('ganesh-navaratri', 'Ganesh Navaratri (Vinayaka Navaratrulu)', 'गणेश नवरात्र पूजा', 'homams-special',
   'Lord Ganapathi (Vighneshwara)',
   array['Vinayaka Chavithi', 'Bhadrapada Masam', 'Community Ganesh Utsav'],
   'Daily worship of Lord Ganapathi through the nine days of Vinayaka Navaratri, from Chavithi to the farewell pooja.',
   'On Vinayaka Chavithi the Pandit performs Prana Pratishtha of the Ganapathi idol with Ganapathi pooja, Sankalpam and Kalasha sthapana, followed by Shodashopachara pooja and archana with the traditional ekavimshati patra (21 kinds of leaves). On each of the following days the Pandit performs about an hour of pooja with Ashtottara Shatanamavali, naivedyam of undrallu or modakams and mangala harathi. On the final day the Uttara pooja is performed before the idol is reverently bid farewell for nimajjanam as per family or community custom.',
   'Vinayaka Navaratri celebrates the birth of Lord Ganapathi; devotees worship him through the festival days seeking wisdom, prosperity and the removal of obstacles for the whole family or community.',
   60, null::integer, false, 11000, 40,
   $j${
     "te": {
       "name": "గణేష్ నవరాత్రులు",
       "deity": "శ్రీ గణపతి (విఘ్నేశ్వరుడు)",
       "short_description": "వినాయక చవితి నుండి ఉద్వాసన పూజ వరకు తొమ్మిది రోజులూ శ్రీ గణపతికి నిత్య పూజ.",
       "description": "వినాయక చవితి రోజున పురోహితులు గణపతి పూజ, సంకల్పం మరియు కలశ స్థాపనతో విగ్రహానికి ప్రాణ ప్రతిష్ఠ చేసి, షోడశోపచార పూజ మరియు ఏకవింశతి పత్ర పూజ (21 రకాల పత్రాలతో) చేస్తారు. తరువాతి ప్రతి రోజూ సుమారు ఒక గంట పాటు అష్టోత్తర శతనామావళి, ఉండ్రాళ్ళు లేదా మోదకాల నైవేద్యం మరియు మంగళ హారతితో పూజ జరుగుతుంది. చివరి రోజున ఉత్తర పూజ చేసి, కుటుంబ లేదా సమాజ ఆచారం ప్రకారం నిమజ్జనానికి విగ్రహానికి భక్తితో ఉద్వాసన పలుకుతారు.",
       "significance": "వినాయక నవరాత్రులు శ్రీ గణపతి జన్మోత్సవం; కుటుంబానికి లేదా సమాజానికి జ్ఞానం, సమృద్ధి కలగాలని, విఘ్నాలు తొలగాలని భక్తులు పండుగ రోజులన్నీ స్వామిని ఆరాధిస్తారు.",
       "occasions": ["వినాయక చవితి", "భాద్రపద మాసం", "సామూహిక గణేష్ ఉత్సవం"]
     },
     "hi": {
       "name": "गणेश नवरात्रि (गणेशोत्सव)",
       "deity": "भगवान गणपति (विघ्नेश्वर)",
       "short_description": "गणेश चतुर्थी से विसर्जन पूजा तक नौ दिनों तक श्री गणपति की दैनिक पूजा।",
       "description": "गणेश चतुर्थी के दिन पंडित जी गणपति पूजा, संकल्प और कलश स्थापना के साथ मूर्ति की प्राण प्रतिष्ठा करते हैं, फिर षोडशोपचार पूजा और 21 प्रकार के पत्तों से एकविंशति पत्र पूजा करते हैं। इसके बाद हर दिन लगभग एक घंटे अष्टोत्तर शतनामावली, मोदक के नैवेद्य और मंगल आरती के साथ पूजा होती है। अंतिम दिन उत्तर पूजा करके परिवार या समाज की परंपरा के अनुसार विसर्जन के लिए श्रद्धापूर्वक विदाई दी जाती है।",
       "significance": "गणेश नवरात्रि भगवान गणपति का जन्मोत्सव है; परिवार या समाज के लिए ज्ञान, समृद्धि और विघ्नों के निवारण की कामना से भक्त पूरे उत्सव में उनकी आराधना करते हैं।",
       "occasions": ["गणेश चतुर्थी", "भाद्रपद मास", "सार्वजनिक गणेशोत्सव"]
     }
   }$j$),

  ('shanti-pooja', 'Shanti Poojas', 'शान्ति पूजा', 'homams-special',
   'As per the Shanti performed (Navagraha, Nakshatra devata and others)',
   array['Difficult Planetary Periods', 'Birth Star Occasions', 'Before Important Events', 'Family Well-being'],
   'Peace-giving poojas tailored to your need — the Pandit confirms the rituals, duration and final dakshina with you.',
   'Shanti poojas are performed to seek peace and the removal of obstacles — for example during a difficult planetary period, on occasions related to one''s birth star, or before an important family event. The Pandit first understands your purpose and family tradition, then performs Ganapathi pooja, Sankalpam and Kalasha sthapana, followed by japa and pooja of the relevant devatas and, where required, a homam with Poornahuti. The program ends with mangala harathi, mantra pushpam and blessings. Because the rituals depend on the Shanti chosen, the duration is 1 to 3 hours and the dakshina starts at the amount shown.',
   'Devotees perform Shanti poojas with faith that the grace of the presiding devatas brings calm, harmony and well-being to the family.',
   60, 180, true, 5000, 41,
   $j${
     "te": {
       "name": "శాంతి పూజలు",
       "deity": "చేసే శాంతిని బట్టి (నవగ్రహాలు, నక్షత్ర దేవతలు మొదలైనవి)",
       "short_description": "మీ అవసరానికి తగిన శాంతి పూజలు — కార్యక్రమం, సమయం మరియు దక్షిణను పురోహితులు మీతో నిర్ణయిస్తారు.",
       "description": "గ్రహ దోషాలు ఉన్న కాలంలో, జన్మ నక్షత్రానికి సంబంధించిన సందర్భాలలో లేదా ముఖ్యమైన కుటుంబ కార్యానికి ముందు శాంతి మరియు విఘ్న నివారణ కోసం శాంతి పూజలు చేస్తారు. పురోహితులు ముందుగా మీ ఉద్దేశం మరియు కుటుంబ ఆచారాన్ని తెలుసుకుని, గణపతి పూజ, సంకల్పం, కలశ స్థాపన చేసి, సంబంధిత దేవతల జపం, పూజ మరియు అవసరమైతే పూర్ణాహుతితో హోమం నిర్వహిస్తారు. మంగళ హారతి, మంత్రపుష్పం మరియు ఆశీర్వచనంతో కార్యక్రమం ముగుస్తుంది. పూజా కార్యక్రమాన్ని బట్టి సమయం 1 నుండి 3 గంటలు; దక్షిణ చూపిన మొత్తం నుండి ప్రారంభమవుతుంది.",
       "significance": "సంబంధిత దేవతల అనుగ్రహంతో కుటుంబానికి ప్రశాంతత, సామరస్యం, శ్రేయస్సు కలుగుతాయనే విశ్వాసంతో భక్తులు శాంతి పూజలు చేస్తారు.",
       "occasions": ["గ్రహ దోష కాలం", "జన్మ నక్షత్ర సందర్భాలు", "ముఖ్య కార్యాలకు ముందు", "కుటుంబ శ్రేయస్సు"]
     },
     "hi": {
       "name": "शांति पूजा",
       "deity": "की जाने वाली शांति के अनुसार (नवग्रह, नक्षत्र देवता आदि)",
       "short_description": "आपकी आवश्यकता के अनुसार शांति पूजा — कार्यक्रम, समय और अंतिम दक्षिणा पंडित जी आपके साथ तय करते हैं।",
       "description": "कठिन ग्रह-दशा के समय, जन्म नक्षत्र से जुड़े अवसरों पर या किसी महत्वपूर्ण पारिवारिक कार्य से पहले शांति और विघ्न-निवारण के लिए शांति पूजा की जाती है। पंडित जी पहले आपका उद्देश्य और पारिवारिक परंपरा समझते हैं, फिर गणपति पूजा, संकल्प और कलश स्थापना करके संबंधित देवताओं का जप, पूजा और आवश्यकता हो तो पूर्णाहुति सहित हवन करते हैं। मंगल आरती, मंत्रपुष्प और आशीर्वाद के साथ कार्यक्रम संपन्न होता है। पूजा कार्यक्रम के अनुसार समय 1 से 3 घंटे होता है और दक्षिणा दिखाई गई राशि से आरंभ होती है।",
       "significance": "संबंधित देवताओं की कृपा से परिवार में शांति, सामंजस्य और कल्याण आता है — इसी श्रद्धा से भक्त शांति पूजा करते हैं।",
       "occasions": ["कठिन ग्रह-दशा", "जन्म नक्षत्र के अवसर", "महत्वपूर्ण कार्यों से पहले", "परिवार का कल्याण"]
     }
   }$j$),

  ('dosha-nivarana', 'Dosha Nivarana Pooja', 'दोष निवारण पूजा', 'homams-special',
   'As per the dosha (Navagraha, Naga devata, Rahu–Ketu and others)',
   array['As Advised by Your Astrologer', 'Before Marriage', 'Graha Dosha', 'Naga Dosha'],
   'Remedial pooja for doshas indicated in one''s horoscope — the Pandit confirms the rituals and final dakshina with you.',
   'Dosha Nivarana poojas are remedial rituals that families perform when a horoscope indicates a dosha — for example Kuja (Mangala) dosha, Naga dosha, Kala Sarpa dosha or other graha doshas. The Pandit first goes through the details shared by you or your astrologer, then performs Ganapathi pooja, Sankalpam and Kalasha sthapana, followed by the pooja, japa and, where prescribed, the homam for the concerned devatas, concluding with Poornahuti, mangala harathi and blessings. Because the rituals depend on the dosha, the duration is 1 to 3 hours and the dakshina starts at the amount shown.',
   'In tradition, these remedies are performed with faith to seek the grace of the concerned devatas and relief from the obstacles associated with the dosha.',
   60, 180, true, 5000, 42,
   $j${
     "te": {
       "name": "దోష నివారణ పూజ",
       "deity": "దోషాన్ని బట్టి (నవగ్రహాలు, నాగ దేవత, రాహు–కేతువులు మొదలైనవి)",
       "short_description": "జాతకంలో సూచించిన దోషాలకు పరిహార పూజ — కార్యక్రమం మరియు దక్షిణను పురోహితులు మీతో నిర్ణయిస్తారు.",
       "description": "జాతకంలో కుజ (మంగళ) దోషం, నాగ దోషం, కాలసర్ప దోషం లేదా ఇతర గ్రహ దోషాలు సూచించినప్పుడు కుటుంబాలు చేసే పరిహార కార్యక్రమాలే దోష నివారణ పూజలు. పురోహితులు ముందుగా మీరు లేదా మీ జ్యోతిష్యులు ఇచ్చిన వివరాలను పరిశీలించి, గణపతి పూజ, సంకల్పం, కలశ స్థాపన చేసి, సంబంధిత దేవతలకు పూజ, జపం మరియు నిర్దేశించినట్లయితే హోమం నిర్వహించి, పూర్ణాహుతి, మంగళ హారతి మరియు ఆశీర్వచనంతో ముగిస్తారు. దోషాన్ని బట్టి సమయం 1 నుండి 3 గంటలు; దక్షిణ చూపిన మొత్తం నుండి ప్రారంభమవుతుంది.",
       "significance": "సంబంధిత దేవతల అనుగ్రహం మరియు దోషానికి సంబంధించిన విఘ్నాల నుండి ఉపశమనం కోసం సంప్రదాయంలో ఈ పరిహారాలను శ్రద్ధతో చేస్తారు.",
       "occasions": ["జ్యోతిష్యుల సూచన మేరకు", "వివాహానికి ముందు", "గ్రహ దోషం", "నాగ దోషం"]
     },
     "hi": {
       "name": "दोष निवारण पूजा",
       "deity": "दोष के अनुसार (नवग्रह, नाग देवता, राहु–केतु आदि)",
       "short_description": "कुंडली में बताए गए दोषों के लिए उपाय पूजा — कार्यक्रम और अंतिम दक्षिणा पंडित जी आपके साथ तय करते हैं।",
       "description": "जब कुंडली में मंगल दोष, नाग दोष, कालसर्प दोष या अन्य ग्रह दोष बताए जाते हैं, तब परिवार उपाय के रूप में दोष निवारण पूजा करवाते हैं। पंडित जी पहले आपके या आपके ज्योतिषी के दिए विवरण देखते हैं, फिर गणपति पूजा, संकल्प और कलश स्थापना करके संबंधित देवताओं की पूजा, जप और निर्देश हो तो हवन करते हैं, और पूर्णाहुति, मंगल आरती व आशीर्वाद के साथ समापन करते हैं। दोष के अनुसार समय 1 से 3 घंटे होता है और दक्षिणा दिखाई गई राशि से आरंभ होती है।",
       "significance": "परंपरा में ये उपाय संबंधित देवताओं की कृपा और दोष से जुड़ी बाधाओं से राहत के लिए श्रद्धा से किए जाते हैं।",
       "occasions": ["ज्योतिषी की सलाह पर", "विवाह से पहले", "ग्रह दोष", "नाग दोष"]
     }
   }$j$),

  ('linga-dharana', 'Linga Dharana (Ishtalinga Deeksha)', 'लिङ्गधारणम्', 'traditional-rituals',
   'Lord Shiva (Ishtalinga)',
   array['Naming / Early Childhood', 'Deeksha', 'Veerashaiva Tradition'],
   'The sacred Veerashaiva rite of receiving the Ishtalinga, to be worn on the body for life.',
   'In the Veerashaiva tradition, Linga Dharana is the rite in which the Guru or Jangama invests a devotee with the Ishtalinga, the personal emblem of Lord Shiva. After Ganapathi pooja and Sankalpam, the Ishtalinga is purified with abhishekam and adorned with vibhuti, and worshipped with bilva and flowers. The Guru imparts the Panchakshari mantra and ties the Linga on the devotee — traditionally in a silver casket (karadige) or with a sacred thread — and blesses them. It is performed for children (often soon after birth) and for those taking deeksha, following family custom.',
   'The Ishtalinga worn on the body is a lifelong reminder of Lord Shiva''s presence; devotees worship it daily as part of their spiritual practice.',
   60, null, false, 3000, 43,
   $j${
     "te": {
       "name": "లింగధారణ",
       "deity": "పరమేశ్వరుడు (ఇష్టలింగం)",
       "short_description": "జీవితాంతం శరీరంపై ధరించే ఇష్టలింగాన్ని స్వీకరించే పవిత్ర వీరశైవ సంస్కారం.",
       "description": "వీరశైవ సంప్రదాయంలో, గురువు లేదా జంగమయ్య భక్తునికి శివుని వ్యక్తిగత చిహ్నమైన ఇష్టలింగాన్ని ధరింపజేసే సంస్కారమే లింగధారణ. గణపతి పూజ మరియు సంకల్పం తర్వాత ఇష్టలింగానికి అభిషేకం చేసి, విభూతితో అలంకరించి, బిల్వపత్రాలు మరియు పుష్పాలతో పూజిస్తారు. గురువు పంచాక్షరీ మంత్రాన్ని ఉపదేశించి, సంప్రదాయం ప్రకారం వెండి కరడిగెలో లేదా పవిత్ర దారంతో లింగాన్ని భక్తునికి ధరింపజేసి ఆశీర్వదిస్తారు. కుటుంబ ఆచారం ప్రకారం పిల్లలకు (తరచుగా పుట్టిన కొద్ది కాలంలో) మరియు దీక్ష స్వీకరించే వారికి ఇది చేస్తారు.",
       "significance": "శరీరంపై ధరించిన ఇష్టలింగం శివుని సాన్నిధ్యాన్ని జీవితాంతం గుర్తుచేస్తుంది; భక్తులు దానిని నిత్యం పూజిస్తారు.",
       "occasions": ["నామకరణం / బాల్యం", "దీక్ష", "వీరశైవ సంప్రదాయం"]
     },
     "hi": {
       "name": "लिंग धारण (इष्टलिंग दीक्षा)",
       "deity": "भगवान शिव (इष्टलिंग)",
       "short_description": "जीवनभर शरीर पर धारण किए जाने वाले इष्टलिंग को ग्रहण करने का पवित्र वीरशैव संस्कार।",
       "description": "वीरशैव परंपरा में लिंग धारण वह संस्कार है जिसमें गुरु या जंगम भक्त को भगवान शिव का व्यक्तिगत प्रतीक इष्टलिंग धारण कराते हैं। गणपति पूजा और संकल्प के बाद इष्टलिंग का अभिषेक करके भस्म से श्रृंगार किया जाता है और बिल्वपत्र व पुष्पों से पूजा होती है। गुरु पंचाक्षरी मंत्र का उपदेश देकर परंपरा के अनुसार चाँदी के करडिगे में या पवित्र धागे से लिंग भक्त को धारण कराते हैं और आशीर्वाद देते हैं। पारिवारिक परंपरा के अनुसार यह बच्चों के लिए (अक्सर जन्म के कुछ समय बाद) और दीक्षा लेने वालों के लिए किया जाता है।",
       "significance": "शरीर पर धारण किया गया इष्टलिंग जीवनभर भगवान शिव की उपस्थिति का स्मरण कराता है; भक्त प्रतिदिन उसकी पूजा करते हैं।",
       "occasions": ["नामकरण / बाल्यावस्था", "दीक्षा", "वीरशैव परंपरा"]
     }
   }$j$),

  ('sahasra-lingarchana', 'Sahasra Lingarchana', 'सहस्रलिङ्गार्चनम्', 'homams-special',
   'Lord Shiva (Sahasra Linga)',
   array['Karthika Masam', 'Maha Shivaratri', 'Mondays (Somavaram)', 'Pradosham'],
   'Worship of a thousand Shivalingas with abhishekam, bilva archana and Vedic chanting.',
   'After Ganapathi pooja, Sankalpam and Kalasha sthapana, the Pandit worships a thousand Shivalingas — traditionally small lingas made of clay arranged for the pooja, or a Sahasra Linga — with abhishekam of sacred dravyas while chanting Sri Rudram and the Panchakshari mantra. The lingas are adorned with vibhuti, chandanam and flowers, and archana is offered with bilva leaves and the Shiva Sahasranama. The pooja concludes with naivedyam, mangala harathi and mantra pushpam.',
   'Worshipping Lord Shiva in a thousand forms is regarded as especially meritorious, particularly in Karthika Masam and on Maha Shivaratri.',
   150, null, false, 5000, 44,
   $j${
     "te": {
       "name": "సహస్ర లింగార్చన",
       "deity": "పరమేశ్వరుడు (సహస్ర లింగం)",
       "short_description": "అభిషేకం, బిల్వార్చన మరియు వేద మంత్రాలతో వేయి శివలింగాలకు అర్చన.",
       "description": "గణపతి పూజ, సంకల్పం మరియు కలశ స్థాపన తర్వాత పురోహితులు వేయి శివలింగాలను — సంప్రదాయంగా పూజ కోసం మట్టితో చేసిన చిన్న లింగాలను లేదా సహస్ర లింగాన్ని — శ్రీ రుద్రం మరియు పంచాక్షరీ మంత్రం జపిస్తూ పవిత్ర ద్రవ్యాలతో అభిషేకిస్తారు. లింగాలను విభూతి, చందనం, పుష్పాలతో అలంకరించి, బిల్వపత్రాలతో శివ సహస్రనామార్చన చేస్తారు. నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో పూజ సంపూర్ణమవుతుంది.",
       "significance": "ముఖ్యంగా కార్తీక మాసంలో, మహా శివరాత్రి రోజున వేయి రూపాలలో పరమేశ్వరుని ఆరాధించడం విశేష పుణ్యప్రదంగా భావిస్తారు.",
       "occasions": ["కార్తీక మాసం", "మహా శివరాత్రి", "సోమవారం", "ప్రదోషం"]
     },
     "hi": {
       "name": "सहस्र लिंगार्चन",
       "deity": "भगवान शिव (सहस्र लिंग)",
       "short_description": "अभिषेक, बिल्वार्चन और वैदिक मंत्रों के साथ एक हज़ार शिवलिंगों की अर्चना।",
       "description": "गणपति पूजा, संकल्प और कलश स्थापना के बाद पंडित जी एक हज़ार शिवलिंगों का — परंपरा से पूजा के लिए मिट्टी से बने छोटे लिंग या सहस्र लिंग — श्री रुद्रम और पंचाक्षरी मंत्र का जाप करते हुए पवित्र द्रव्यों से अभिषेक करते हैं। लिंगों का भस्म, चंदन और पुष्पों से श्रृंगार करके बिल्वपत्रों से शिव सहस्रनाम अर्चना की जाती है। नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ पूजा संपन्न होती है।",
       "significance": "विशेषकर कार्तिक मास और महाशिवरात्रि पर एक हज़ार रूपों में भगवान शिव की आराधना अत्यंत पुण्यदायी मानी जाती है।",
       "occasions": ["कार्तिक मास", "महाशिवरात्रि", "सोमवार", "प्रदोष"]
     }
   }$j$)

) as v(slug, name, name_sanskrit, category_slug, deity, occasions, short_description, description,
       significance, duration, duration_max, varies, dakshina, sort_order, tr)
join public.pooja_categories c on c.slug = v.category_slug
on conflict (slug) do update set
  name                 = excluded.name,
  name_sanskrit        = excluded.name_sanskrit,
  category_id          = excluded.category_id,
  deity                = excluded.deity,
  occasions            = excluded.occasions,
  short_description    = excluded.short_description,
  description          = excluded.description,
  significance         = excluded.significance,
  duration_minutes     = excluded.duration_minutes,
  duration_max_minutes = excluded.duration_max_minutes,
  price_varies         = excluded.price_varies,
  base_dakshina        = excluded.base_dakshina,
  is_active            = excluded.is_active,
  sort_order           = excluded.sort_order,
  translations         = excluded.translations;

-- -------------------------------------------------------------------------------------
-- 3. Samagri checklists for the new poojas, based on the closest existing pooja
--    (the Pandit confirms specifics; Admin can edit them in Admin → Samagri)
-- -------------------------------------------------------------------------------------
insert into public.pooja_samagri_map (pooja_id, samagri_item_id, quantity, is_optional, note, sort_order, default_qty)
select dst.id, m.samagri_item_id, m.quantity, m.is_optional, m.note, m.sort_order, m.default_qty
from (values
  ('ganesh-navaratri',    'ganapathi-pooja'),
  ('shanti-pooja',        'navagraha-shanti'),
  ('dosha-nivarana',      'navagraha-shanti'),
  ('linga-dharana',       'linga-aaradhana'),
  ('sahasra-lingarchana', 'rudrabhishekam')
) as x(dst_slug, src_slug)
join public.poojas dst on dst.slug = x.dst_slug
join public.poojas src on src.slug = x.src_slug
join public.pooja_samagri_map m on m.pooja_id = src.id
on conflict (pooja_id, samagri_item_id) do nothing;

-- Check
do $$
declare v_n integer;
begin
  select count(*) into v_n from public.poojas where is_active;
  if v_n < 44 then raise exception 'Expected at least 44 active poojas, found %', v_n; end if;
  if exists (select 1 from public.poojas p where p.slug in ('ganesh-navaratri', 'shanti-pooja', 'dosha-nivarana', 'linga-dharana', 'sahasra-lingarchana')
             and not exists (select 1 from public.pooja_samagri_map m where m.pooja_id = p.id)) then
    raise exception 'A new pooja has no samagri checklist';
  end if;
end $$;
