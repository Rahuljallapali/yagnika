-- =====================================================================================
-- Yagnika catalog: 4 categories + 39 poojas, in English (columns) + Telugu / Hindi (translations).
-- Idempotent: safe to run any number of times (upserts on slug). Runs after seed.sql.
--   * 5 poojas from seed.sql are reused by slug (satyanarayana-puja, griha-pravesh,
--     ganapati-homam, rudrabhishekam, navagraha-shanti); their samagri_kit_price is left alone
--     because it is derived by trigger from pooja_samagri_map.
--   * vastu-shanti is hidden (is_active = false), not deleted.
--   * The 5 old seed.sql categories are removed once nothing references them.
-- Translations shape: see migrations/20261209000000_i18n.sql.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Categories
-- -------------------------------------------------------------------------------------
insert into public.pooja_categories (slug, name, description, sort_order, translations)
select v.slug, v.name, v.description, v.sort_order, v.tr::jsonb
from (values
  ('poojas-vrathams', 'Poojas & Vrathams',
   'Home poojas and sacred vrathams offered to the deities with devotion, in the traditional Telugu way.',
   1,
   $j${
     "te": {"name": "పూజలు మరియు వ్రతాలు",
            "description": "సంప్రదాయ తెలుగు పద్ధతిలో దేవతలను భక్తిశ్రద్ధలతో ఆరాధించే గృహ పూజలు మరియు పవిత్ర వ్రతాలు."},
     "hi": {"name": "पूजा और व्रत",
            "description": "पारंपरिक तेलुगु विधि से देवताओं की श्रद्धा और भक्ति के साथ की जाने वाली गृह पूजाएँ और पवित्र व्रत।"}
   }$j$),
  ('ceremonies', 'Ceremonies & Religious Services',
   'Samskaras, family ceremonies, divine kalyanams and other religious services for life''s important occasions.',
   2,
   $j${
     "te": {"name": "శుభకార్యాలు మరియు ఇతర సేవలు",
            "description": "జీవితంలోని ముఖ్యమైన సందర్భాలకు సంస్కారాలు, శుభకార్యాలు, దివ్య కళ్యాణాలు మరియు ఇతర ధార్మిక సేవలు."},
     "hi": {"name": "संस्कार और धार्मिक सेवाएँ",
            "description": "जीवन के महत्वपूर्ण अवसरों के लिए संस्कार, पारिवारिक शुभ कार्य, दिव्य कल्याणोत्सव और अन्य धार्मिक सेवाएँ।"}
   }$j$),
  ('homams-special', 'Homams & Special Poojas',
   'Sacred fire rituals, Rudra abhishekams and special poojas for new beginnings, festivals and special sankalpams.',
   3,
   $j${
     "te": {"name": "హోమాలు మరియు ప్రత్యేక పూజలు",
            "description": "నూతన ప్రారంభాలు, పండుగలు మరియు ప్రత్యేక సంకల్పాల కోసం హోమాలు, రుద్రాభిషేకాలు మరియు విశేష పూజలు."},
     "hi": {"name": "होम और विशेष पूजाएँ",
            "description": "नए आरंभ, पर्वों और विशेष संकल्पों के लिए पवित्र होम, रुद्राभिषेक और विशेष पूजाएँ।"}
   }$j$),
  ('traditional-rituals', 'Traditional Rituals',
   'Traditional rites performed as per Vedic custom, including solemn rites of remembrance for departed ancestors.',
   4,
   $j${
     "te": {"name": "సాంప్రదాయ కర్మలు",
            "description": "వైదిక సంప్రదాయం ప్రకారం నిర్వహించే కర్మలు, దివంగత పితృదేవతలను శ్రద్ధతో స్మరించుకునే పితృకార్యాలతో సహా."},
     "hi": {"name": "पारंपरिक कर्म",
            "description": "वैदिक परंपरा के अनुसार किए जाने वाले कर्म, जिनमें दिवंगत पितरों की श्रद्धापूर्वक स्मृति के कर्म भी शामिल हैं।"}
   }$j$)
) as v(slug, name, description, sort_order, tr)
on conflict (slug) do update set
  name         = excluded.name,
  description  = excluded.description,
  sort_order   = excluded.sort_order,
  translations = excluded.translations;

-- -------------------------------------------------------------------------------------
-- Poojas
-- -------------------------------------------------------------------------------------
insert into public.poojas (slug, name, name_sanskrit, category_id, deity, occasions, short_description,
                           description, significance, duration_minutes, base_dakshina, samagri_kit_price,
                           is_active, sort_order, translations)
select v.slug, v.name, v.name_sanskrit, c.id, v.deity, v.occasions, v.short_description,
       v.description, v.significance, v.duration, v.dakshina, 0,
       true, v.sort_order, v.tr::jsonb
from (values

  -- ===================================================================================
  -- Poojas & Vrathams
  -- ===================================================================================
  ('ganapathi-pooja', 'Ganapathi Pooja', 'श्री गणपति पूजनम्', 'poojas-vrathams',
   'Lord Ganapathi (Vighneshwara)',
   array['New Beginnings', 'Vinayaka Chavithi', 'Sankashti Chaturthi', 'Before Any Auspicious Event'],
   'Worship of Lord Ganapathi, the remover of obstacles, before any new beginning.',
   'The Pandit begins with Achamanam, Sankalpam and Kalasha pooja, then invokes Lord Ganapathi through Dhyanam and Avahanam. Shodashopachara pooja is offered with durva grass, flowers and akshatas, followed by the chanting of the Ganapathi Ashtottara Shatanamavali. The pooja concludes with naivedyam of undrallu or modakams, mangala harathi and mantra pushpam.',
   'Lord Ganapathi is worshipped first in every Hindu rite; this pooja is offered seeking his blessings for a smooth and auspicious start.',
   60, 1500, 1,
   $j${
     "te": {
       "name": "గణపతి పూజ",
       "deity": "శ్రీ గణపతి (విఘ్నేశ్వరుడు)",
       "short_description": "ఏ శుభకార్యమైనా ప్రారంభించే ముందు విఘ్నాలను తొలగించే శ్రీ గణపతిని ఆరాధించే పూజ.",
       "description": "పురోహితులు ఆచమనం, సంకల్పం మరియు కలశ పూజతో ప్రారంభించి, ధ్యాన ఆవాహనలతో శ్రీ గణపతిని ఆహ్వానిస్తారు. గరిక, పుష్పాలు మరియు అక్షతలతో షోడశోపచార పూజ చేసి, గణపతి అష్టోత్తర శతనామావళి పఠిస్తారు. ఉండ్రాళ్ళు లేదా మోదకాల నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో పూజ సంపూర్ణమవుతుంది.",
       "significance": "ప్రతి శుభకార్యంలో ముందుగా పూజించబడే విఘ్నేశ్వరుని ఆశీస్సులతో కార్యాలు నిర్విఘ్నంగా, శుభప్రదంగా సాగాలని ఈ పూజ చేస్తారు.",
       "occasions": ["నూతన ప్రారంభాలు", "వినాయక చవితి", "సంకష్ట హర చతుర్థి", "శుభకార్యాలకు ముందు"]
     },
     "hi": {
       "name": "गणपति पूजा",
       "deity": "भगवान गणपति (विघ्नेश्वर)",
       "short_description": "किसी भी शुभ कार्य के आरंभ से पहले विघ्नहर्ता श्री गणपति की आराधना।",
       "description": "पंडित जी आचमन, संकल्प और कलश पूजा से आरंभ करके ध्यान और आवाहन द्वारा श्री गणपति का आह्वान करते हैं। दूर्वा, पुष्प और अक्षत से षोडशोपचार पूजा की जाती है और गणपति अष्टोत्तर शतनामावली का पाठ होता है। मोदक के नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ पूजा संपन्न होती है।",
       "significance": "हर शुभ कार्य में सबसे पहले पूजे जाने वाले विघ्नेश्वर के आशीर्वाद से कार्य निर्विघ्न और मंगलमय हों, इस भाव से यह पूजा की जाती है।",
       "occasions": ["नए कार्य का आरंभ", "गणेश चतुर्थी", "संकष्टी चतुर्थी", "शुभ कार्यों से पहले"]
     }
   }$j$),

  ('lakshmi-devi-pooja', 'Lakshmi Devi Pooja', 'श्री महालक्ष्मी पूजनम्', 'poojas-vrathams',
   'Goddess Sri Mahalakshmi',
   array['Fridays', 'Deepavali', 'Dhana Trayodashi', 'New Business'],
   'Worship of Goddess Sri Mahalakshmi for prosperity, auspiciousness and harmony in the home.',
   'After Ganapathi pooja and Sankalpam, the Pandit sets up the Kalasham and invokes Sri Mahalakshmi into it or into her image. Shodashopachara pooja is performed with kumkuma, lotus or red flowers and akshatas, while the Sri Suktam and the Lakshmi Ashtottara Shatanamavali are chanted. Naivedyam, mangala harathi and mantra pushpam conclude the pooja.',
   'Sri Mahalakshmi, the consort of Lord Vishnu, is the giver of every kind of wealth; she is worshipped for prosperity, auspiciousness and contentment in the family.',
   90, 2100, 2,
   $j${
     "te": {
       "name": "లక్ష్మీ దేవి పూజ",
       "deity": "శ్రీ మహాలక్ష్మి",
       "short_description": "ఇంట్లో సిరిసంపదలు, శుభం మరియు సౌఖ్యం కోసం శ్రీ మహాలక్ష్మి అమ్మవారిని ఆరాధించే పూజ.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు కలశాన్ని స్థాపించి, అందులో లేదా అమ్మవారి ప్రతిమలో శ్రీ మహాలక్ష్మిని ఆవాహన చేస్తారు. కుంకుమ, తామర లేదా ఎర్రని పుష్పాలు మరియు అక్షతలతో షోడశోపచార పూజ చేస్తూ శ్రీసూక్తం మరియు లక్ష్మీ అష్టోత్తర శతనామావళి పఠిస్తారు. నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో పూజ సంపూర్ణమవుతుంది.",
       "significance": "శ్రీ మహావిష్ణువు దేవేరి అయిన శ్రీ మహాలక్ష్మి సకల సంపదలకు అధిదేవత; కుటుంబంలో ఐశ్వర్యం, శుభం మరియు సంతృప్తి కోసం అమ్మవారిని భక్తితో పూజిస్తారు.",
       "occasions": ["శుక్రవారం", "దీపావళి", "ధన త్రయోదశి", "నూతన వ్యాపారం"]
     },
     "hi": {
       "name": "लक्ष्मी देवी पूजा",
       "deity": "माता श्री महालक्ष्मी",
       "short_description": "घर में सुख-समृद्धि, मंगल और शांति के लिए माता श्री महालक्ष्मी की आराधना।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी कलश स्थापित करके उसमें या देवी की प्रतिमा में श्री महालक्ष्मी का आवाहन करते हैं। कुमकुम, कमल या लाल पुष्पों और अक्षत से षोडशोपचार पूजा की जाती है तथा श्रीसूक्त और लक्ष्मी अष्टोत्तर शतनामावली का पाठ होता है। नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ पूजा संपन्न होती है।",
       "significance": "भगवान विष्णु की अर्धांगिनी श्री महालक्ष्मी सभी प्रकार की संपदा की अधिष्ठात्री हैं; परिवार में ऐश्वर्य, मंगल और संतोष के लिए उनकी श्रद्धापूर्वक पूजा की जाती है।",
       "occasions": ["शुक्रवार", "दीपावली", "धनतेरस", "नया व्यवसाय"]
     }
   }$j$),

  ('durga-pooja', 'Durga Pooja', 'श्री दुर्गा पूजनम्', 'poojas-vrathams',
   'Goddess Durga',
   array['Navaratri', 'Durgashtami', 'Tuesdays / Fridays', 'Protection & Courage'],
   'Worship of Goddess Durga, the protecting Divine Mother, for strength, courage and freedom from fear.',
   'Following Ganapathi pooja, Sankalpam and Kalasha sthapana, the Pandit invokes Goddess Durga and performs Shodashopachara pooja with red flowers, kumkuma and akshatas. Kumkuma archana is offered with the Durga Ashtottara Shatanamavali, and stotras such as the Durga Saptashloki are recited. The pooja ends with naivedyam, mangala harathi and mantra pushpam.',
   'Goddess Durga is the Divine Mother who overcomes evil; devotees worship her seeking protection, courage and peace for the family.',
   90, 2500, 3,
   $j${
     "te": {
       "name": "దుర్గ పూజ",
       "deity": "శ్రీ దుర్గా దేవి",
       "short_description": "రక్షణ, ధైర్యం మరియు భయరహిత జీవనం కోసం జగన్మాత శ్రీ దుర్గా దేవిని ఆరాధించే పూజ.",
       "description": "గణపతి పూజ, సంకల్పం మరియు కలశ స్థాపన తర్వాత పురోహితులు శ్రీ దుర్గా దేవిని ఆవాహన చేసి ఎర్రని పుష్పాలు, కుంకుమ మరియు అక్షతలతో షోడశోపచార పూజ చేస్తారు. దుర్గా అష్టోత్తర శతనామావళితో కుంకుమార్చన చేసి, దుర్గా సప్తశ్లోకి వంటి స్తోత్రాలను పఠిస్తారు. నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో పూజ ముగుస్తుంది.",
       "significance": "దుష్టశక్తులను సంహరించే జగన్మాత శ్రీ దుర్గా దేవిని కుటుంబ రక్షణ, ధైర్యం మరియు శాంతి కోసం భక్తులు ఆరాధిస్తారు.",
       "occasions": ["నవరాత్రులు", "దుర్గాష్టమి", "మంగళవారం / శుక్రవారం", "రక్షణ మరియు ధైర్యం కోసం"]
     },
     "hi": {
       "name": "दुर्गा पूजा",
       "deity": "माँ दुर्गा",
       "short_description": "रक्षा, साहस और भय से मुक्ति के लिए जगन्माता माँ दुर्गा की आराधना।",
       "description": "गणपति पूजा, संकल्प और कलश स्थापना के बाद पंडित जी माँ दुर्गा का आवाहन करके लाल पुष्प, कुमकुम और अक्षत से षोडशोपचार पूजा करते हैं। दुर्गा अष्टोत्तर शतनामावली के साथ कुमकुमार्चन किया जाता है और दुर्गा सप्तश्लोकी जैसे स्तोत्रों का पाठ होता है। नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ पूजा संपन्न होती है।",
       "significance": "बुराई का नाश करने वाली जगन्माता माँ दुर्गा की आराधना भक्त परिवार की रक्षा, साहस और शांति की कामना से करते हैं।",
       "occasions": ["नवरात्रि", "दुर्गाष्टमी", "मंगलवार / शुक्रवार", "रक्षा और साहस के लिए"]
     }
   }$j$),

  ('kedareswara-vratham', 'Kedareswara Vratham', 'श्री केदारेश्वर व्रतम्', 'poojas-vrathams',
   'Lord Kedareswara (Shiva) with Goddess Gowri',
   array['Deepavali Amavasya', 'Karthika Masam', 'Family Vratham'],
   'The traditional vratham to Lord Kedareswara, observed by Telugu families especially on Deepavali Amavasya.',
   'After Ganapathi pooja and Sankalpam, the Pandit sets up the Kalasham and invokes Lord Kedareswara together with Goddess Gowri. Shodashopachara pooja and ashtottara archana are offered, and the sacred thoram (vratha thread) is worshipped and tied on the wrist of those observing the vratham. The Kedareswara Vratha Katha is narrated, followed by the traditional naivedyam, mangala harathi and blessings with akshatas.',
   'Observed with faith across generations, the vratham is offered to Lord Shiva for the well-being, unity and prosperity of the family.',
   150, 2500, 4,
   $j${
     "te": {
       "name": "కేదారేశ్వర వ్రతం",
       "deity": "గౌరీ సమేత శ్రీ కేదారేశ్వర స్వామి (పరమేశ్వరుడు)",
       "short_description": "తెలుగు కుటుంబాలు ముఖ్యంగా దీపావళి అమావాస్య నాడు ఆచరించే శ్రీ కేదారేశ్వర స్వామి సంప్రదాయ వ్రతం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు కలశాన్ని స్థాపించి, గౌరీ సమేత శ్రీ కేదారేశ్వర స్వామిని ఆవాహన చేస్తారు. షోడశోపచార పూజ, అష్టోత్తర శతనామార్చన చేసి, పవిత్ర తోరాన్ని పూజించి వ్రతం ఆచరించే వారి చేతికి కడతారు. కేదారేశ్వర వ్రత కథ చెప్పిన తర్వాత సంప్రదాయ నైవేద్యం, మంగళ హారతి మరియు అక్షతలతో ఆశీర్వచనంతో వ్రతం సంపూర్ణమవుతుంది.",
       "significance": "తరతరాలుగా శ్రద్ధతో ఆచరించే ఈ వ్రతాన్ని కుటుంబ క్షేమం, ఐక్యత మరియు అభివృద్ధి కోసం పరమేశ్వరునికి సమర్పిస్తారు.",
       "occasions": ["దీపావళి అమావాస్య", "కార్తీక మాసం", "కుటుంబ వ్రతం"]
     },
     "hi": {
       "name": "केदारेश्वर व्रत",
       "deity": "माता गौरी सहित भगवान केदारेश्वर (शिव)",
       "short_description": "तेलुगु परिवारों द्वारा विशेष रूप से दीपावली अमावस्या पर किया जाने वाला भगवान केदारेश्वर का पारंपरिक व्रत।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी कलश स्थापित करके माता गौरी सहित भगवान केदारेश्वर का आवाहन करते हैं। षोडशोपचार पूजा और अष्टोत्तर शतनामार्चन के बाद पवित्र व्रत-सूत्र (तोरम) की पूजा करके उसे व्रतियों की कलाई पर बाँधा जाता है। केदारेश्वर व्रत कथा के बाद पारंपरिक नैवेद्य, मंगल आरती और अक्षत से आशीर्वाद के साथ व्रत संपन्न होता है।",
       "significance": "पीढ़ियों से श्रद्धापूर्वक किया जाने वाला यह व्रत परिवार के कल्याण, एकता और उन्नति की कामना से भगवान शिव को समर्पित किया जाता है।",
       "occasions": ["दीपावली अमावस्या", "कार्तिक मास", "पारिवारिक व्रत"]
     }
   }$j$),

  -- existing slug (from seed.sql): English text kept, name/category updated
  ('satyanarayana-puja', 'Sri Satyanarayana Swamy Vratham', 'श्री सत्यनारायण व्रतम्', 'poojas-vrathams',
   'Lord Vishnu (Satyanarayana)',
   array['Purnima', 'Housewarming', 'Marriage', 'Birthday', 'Success & Gratitude'],
   'The beloved vrat katha of Lord Vishnu — performed on Purnima and every joyous milestone.',
   'After Ganapati and Navagraha puja, Lord Satyanarayana is worshipped on a mandap of banana stems with Tulsi, Panchamrit and Shodashopachara. The Pandit narrates the five chapters of the Satyanarayana Katha from the Skanda Purana, followed by aarti and distribution of Sheera prasad (rava, ghee, sugar, banana and milk).',
   'Satya (truth) is Narayana. The vrat is undertaken in gratitude and for the fulfilment of wishes, bringing peace and prosperity to the household.',
   150, 3100, 5,
   $j${
     "te": {
       "name": "సత్యనారాయణ స్వామి వ్రతం",
       "deity": "శ్రీ మహావిష్ణువు (శ్రీ సత్యనారాయణ స్వామి)",
       "short_description": "పౌర్ణమి నాడు మరియు ప్రతి శుభ సందర్భంలో భక్తితో ఆచరించే శ్రీ సత్యనారాయణ స్వామి వ్రతం.",
       "description": "గణపతి మరియు నవగ్రహ పూజల తర్వాత, అరటి స్తంభాలతో అలంకరించిన మండపంలో శ్రీ సత్యనారాయణ స్వామిని తులసి, పంచామృతం మరియు షోడశోపచారాలతో పూజిస్తారు. స్కాంద పురాణంలోని సత్యనారాయణ వ్రత కథ ఐదు అధ్యాయాలను పురోహితులు వినిపిస్తారు. అనంతరం హారతి ఇచ్చి, రవ్వ, నెయ్యి, పంచదార, అరటిపండు మరియు పాలతో చేసిన స్వామివారి ప్రసాదాన్ని పంచుతారు.",
       "significance": "సత్యమే నారాయణుడు. కృతజ్ఞతతో మరియు కోరికలు నెరవేరాలని ఈ వ్రతం ఆచరిస్తారు; ఇది ఇంటికి శాంతి, సౌభాగ్యాలను ప్రసాదిస్తుందని భక్తుల విశ్వాసం.",
       "occasions": ["పౌర్ణమి", "గృహప్రవేశం", "వివాహం", "పుట్టినరోజు", "విజయం మరియు కృతజ్ఞత"]
     },
     "hi": {
       "name": "श्री सत्यनारायण स्वामी व्रत",
       "deity": "भगवान विष्णु (श्री सत्यनारायण)",
       "short_description": "भगवान विष्णु की प्रिय व्रत कथा — पूर्णिमा और हर शुभ अवसर पर की जाती है।",
       "description": "गणपति और नवग्रह पूजा के बाद केले के खंभों से बने मंडप पर तुलसी, पंचामृत और षोडशोपचार से भगवान सत्यनारायण की पूजा की जाती है। पंडित जी स्कंद पुराण की सत्यनारायण कथा के पाँच अध्याय सुनाते हैं। इसके बाद आरती होती है और सूजी, घी, चीनी, केले और दूध से बना शीरा प्रसाद बाँटा जाता है।",
       "significance": "सत्य ही नारायण है। यह व्रत कृतज्ञता और मनोकामना पूर्ति की भावना से किया जाता है, और भक्तों की आस्था है कि यह घर में शांति और समृद्धि लाता है।",
       "occasions": ["पूर्णिमा", "गृहप्रवेश", "विवाह", "जन्मदिन", "सफलता और कृतज्ञता"]
     }
   }$j$),

  ('uma-maheshwara-vratham', 'Uma Maheshwara Vratham', 'उमामहेश्वर व्रतम्', 'poojas-vrathams',
   'Lord Shiva & Goddess Parvathi (Uma Maheshwara)',
   array['Bhadrapada Pournami', 'Mondays', 'Wedding Anniversary', 'Marital Harmony'],
   'A vratham worshipping Lord Shiva and Goddess Parvathi together, for harmony in married and family life.',
   'After Ganapathi pooja and Sankalpam, the Pandit invokes Lord Shiva and Goddess Parvathi together as Uma Maheshwara on a Kalasham or in their image. Shodashopachara pooja is performed with bilva leaves, flowers, kumkuma and akshatas, along with the ashtottara archana of both. The Uma Maheshwara Vratha Katha is narrated, and the vratham concludes with naivedyam, mangala harathi and mantra pushpam.',
   'Uma Maheshwara, the divine couple, embody ideal togetherness; couples observe this vratham seeking harmony, understanding and a blessed family life.',
   150, 2500, 6,
   $j${
     "te": {
       "name": "ఉమా మహేశ్వర వ్రతం",
       "deity": "ఉమా మహేశ్వరులు (పార్వతీ పరమేశ్వరులు)",
       "short_description": "దాంపత్య సామరస్యం మరియు కుటుంబ సౌఖ్యం కోసం పార్వతీ పరమేశ్వరులను కలిపి ఆరాధించే వ్రతం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు కలశంపై లేదా ప్రతిమలో పార్వతీ పరమేశ్వరులను ఉమా మహేశ్వరులుగా ఆవాహన చేస్తారు. బిల్వ పత్రాలు, పుష్పాలు, కుంకుమ మరియు అక్షతలతో షోడశోపచార పూజ, ఇద్దరి అష్టోత్తర శతనామార్చన జరుగుతాయి. ఉమా మహేశ్వర వ్రత కథ చెప్పిన తర్వాత నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో వ్రతం సంపూర్ణమవుతుంది.",
       "significance": "ఆదర్శ దంపతులైన ఉమా మహేశ్వరుల అనుగ్రహం కోసం, దాంపత్యంలో ప్రేమ, అవగాహన మరియు కుటుంబ సౌభాగ్యాన్ని కోరుతూ దంపతులు ఈ వ్రతం ఆచరిస్తారు.",
       "occasions": ["భాద్రపద పౌర్ణమి", "సోమవారం", "వివాహ వార్షికోత్సవం", "దాంపత్య సామరస్యం"]
     },
     "hi": {
       "name": "उमा महेश्वर व्रत",
       "deity": "उमा महेश्वर (भगवान शिव और माता पार्वती)",
       "short_description": "दांपत्य सामंजस्य और पारिवारिक सुख के लिए शिव-पार्वती की संयुक्त आराधना का व्रत।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी कलश या प्रतिमा में शिव और पार्वती का उमा महेश्वर रूप में आवाहन करते हैं। बिल्वपत्र, पुष्प, कुमकुम और अक्षत से षोडशोपचार पूजा तथा दोनों का अष्टोत्तर शतनामार्चन होता है। उमा महेश्वर व्रत कथा के बाद नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ व्रत संपन्न होता है।",
       "significance": "आदर्श दिव्य दंपती उमा महेश्वर की कृपा के लिए, दांपत्य में प्रेम, समझ और पारिवारिक सौभाग्य की कामना से दंपती यह व्रत करते हैं।",
       "occasions": ["भाद्रपद पूर्णिमा", "सोमवार", "विवाह वर्षगाँठ", "दांपत्य सामंजस्य"]
     }
   }$j$),

  ('varalakshmi-vratham', 'Varalakshmi Vratham', 'श्री वरलक्ष्मी व्रतम्', 'poojas-vrathams',
   'Goddess Sri Varalakshmi',
   array['Shravana Masam', 'Friday before Shravana Pournami', 'Sumangali Vratham'],
   'The Shravana Masam vratham to Sri Varalakshmi, observed with devotion by married women.',
   'After Ganapathi pooja and Sankalpam, the Pandit invokes Sri Varalakshmi into a Kalasham decorated with a coconut, a new cloth and ornaments. Shodashopachara pooja and ashtottara archana are offered, and the sacred thoram with nine knots is worshipped and tied on the wrist of the women observing the vratham. The Varalakshmi Vratha Katha is narrated, followed by naivedyam, mangala harathi and the offering of vayanam to sumangalis.',
   'Sri Varalakshmi is the boon-giving form of Mahalakshmi; married women observe this vratham praying for the well-being of the family and for saubhagyam, a blessed married life.',
   120, 2100, 7,
   $j${
     "te": {
       "name": "వరలక్ష్మీ వ్రతం",
       "deity": "శ్రీ వరలక్ష్మి అమ్మవారు",
       "short_description": "శ్రావణ మాసంలో ముత్తైదువలు భక్తితో ఆచరించే శ్రీ వరలక్ష్మి అమ్మవారి వ్రతం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు కొబ్బరికాయ, కొత్త వస్త్రం మరియు ఆభరణాలతో అలంకరించిన కలశంలో శ్రీ వరలక్ష్మి అమ్మవారిని ఆవాహన చేస్తారు. షోడశోపచార పూజ, అష్టోత్తర శతనామార్చన చేసి, తొమ్మిది ముడుల తోరాన్ని పూజించి వ్రతం ఆచరించే స్త్రీల చేతికి కడతారు. వరలక్ష్మీ వ్రత కథ చెప్పిన తర్వాత నైవేద్యం, మంగళ హారతి సమర్పించి, ముత్తైదువలకు వాయనాలు ఇస్తారు.",
       "significance": "కోరిన వరాలను ప్రసాదించే శ్రీ మహాలక్ష్మి రూపమైన వరలక్ష్మి అమ్మవారిని కుటుంబ క్షేమం మరియు సౌభాగ్యం కోసం ముత్తైదువలు ఈ వ్రతంతో ఆరాధిస్తారు.",
       "occasions": ["శ్రావణ మాసం", "శ్రావణ పౌర్ణమికి ముందు శుక్రవారం", "ముత్తైదువుల వ్రతం"]
     },
     "hi": {
       "name": "वरलक्ष्मी व्रत",
       "deity": "माता श्री वरलक्ष्मी",
       "short_description": "श्रावण मास में सुहागिन स्त्रियों द्वारा श्रद्धा से किया जाने वाला माता श्री वरलक्ष्मी का व्रत।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी नारियल, नए वस्त्र और आभूषणों से सजे कलश में माता श्री वरलक्ष्मी का आवाहन करते हैं। षोडशोपचार पूजा और अष्टोत्तर शतनामार्चन के बाद नौ गाँठों वाले पवित्र तोरम (रक्षासूत्र) की पूजा करके उसे व्रती स्त्रियों की कलाई पर बाँधा जाता है। वरलक्ष्मी व्रत कथा के बाद नैवेद्य और मंगल आरती होती है, और सुहागिनों को वायनम (सौभाग्य-भेंट) दिया जाता है।",
       "significance": "वर देने वाली महालक्ष्मी के स्वरूप माता वरलक्ष्मी की आराधना सुहागिन स्त्रियाँ परिवार के कल्याण और अखंड सौभाग्य की कामना से करती हैं।",
       "occasions": ["श्रावण मास", "श्रावण पूर्णिमा से पहले का शुक्रवार", "सुहागिन व्रत"]
     }
   }$j$),

  -- ===================================================================================
  -- Ceremonies & Religious Services
  -- ===================================================================================
  ('aksharabhyasam', 'Aksharabhyasam', 'अक्षराभ्यासः', 'ceremonies',
   'Goddess Saraswathi & Lord Ganapathi',
   array['Sri Panchami (Vasantha Panchami)', 'Vijayadashami', 'Before Starting School'],
   'The auspicious samskara in which a child writes the first letters with the blessings of Goddess Saraswathi.',
   'After Ganapathi pooja and Sankalpam, the Pandit performs Shodashopachara pooja to Goddess Saraswathi, the deity of learning, with the child''s books, slate and pen placed before her. Guided by the father or the Pandit, the child then writes Om and the first letters of the alphabet on a plate of rice. The ceremony concludes with harathi and the elders blessing the child with akshatas.',
   'Aksharabhyasam marks the beginning of a child''s education, seeking the blessings of Goddess Saraswathi for knowledge, wisdom and good learning.',
   60, 1500, 8,
   $j${
     "te": {
       "name": "అక్షరాభ్యాసం",
       "deity": "శ్రీ సరస్వతీ దేవి మరియు శ్రీ గణపతి",
       "short_description": "చదువుల తల్లి సరస్వతీ దేవి ఆశీస్సులతో చిన్నారికి అక్షరాలు దిద్దించే శుభ సంస్కారం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు విద్యాధిదేవత శ్రీ సరస్వతీ దేవికి షోడశోపచార పూజ చేస్తారు; చిన్నారి పుస్తకాలు, పలక మరియు బలపం కూడా అమ్మవారి ముందు ఉంచుతారు. తండ్రి లేదా పురోహితుల సహాయంతో చిన్నారి పళ్ళెంలోని బియ్యంపై ఓం మరియు మొదటి అక్షరాలను దిద్దుతుంది. హారతి తర్వాత పెద్దలు అక్షతలతో చిన్నారిని ఆశీర్వదిస్తారు.",
       "significance": "చిన్నారి విద్యాభ్యాసానికి శుభారంభంగా, జ్ఞానం, బుద్ధి మరియు చక్కని చదువు కోసం సరస్వతీ దేవి అనుగ్రహాన్ని కోరుతూ అక్షరాభ్యాసం చేస్తారు.",
       "occasions": ["శ్రీ పంచమి (వసంత పంచమి)", "విజయదశమి", "బడిలో చేర్చే ముందు"]
     },
     "hi": {
       "name": "अक्षराभ्यास",
       "deity": "माता सरस्वती और भगवान गणपति",
       "short_description": "विद्या की देवी माँ सरस्वती के आशीर्वाद से बच्चे को पहली बार अक्षर लिखवाने का शुभ संस्कार।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी विद्या की अधिष्ठात्री माँ सरस्वती की षोडशोपचार पूजा करते हैं, जिसमें बच्चे की पुस्तकें, स्लेट और कलम भी माँ के सामने रखी जाती हैं। पिता या पंडित जी की सहायता से बच्चा थाली में फैले चावल पर ॐ और वर्णमाला के पहले अक्षर लिखता है। आरती के बाद बड़े-बुज़ुर्ग अक्षत डालकर बच्चे को आशीर्वाद देते हैं।",
       "significance": "बच्चे की शिक्षा के शुभारंभ पर ज्ञान, बुद्धि और अच्छी विद्या के लिए माँ सरस्वती की कृपा माँगते हुए अक्षराभ्यास किया जाता है।",
       "occasions": ["वसंत पंचमी", "विजयादशमी", "विद्यालय प्रवेश से पहले"]
     }
   }$j$),

  ('annaprasana', 'Annaprasana', 'अन्नप्राशनम्', 'ceremonies',
   'Lord Ganapathi & the Family Deity',
   array['Baby''s Sixth Month', 'First Rice Feeding', 'Auspicious Muhurtham'],
   'The samskara of a baby''s first taste of rice, blessed with prayers for health and nourishment.',
   'The ceremony begins with Ganapathi pooja, Punyahavachanam and Sankalpam, followed by prayers to the family deity. Sweet rice (paramannam) prepared with ghee is offered to the deity as naivedyam, and the child is then fed a little of it by the father, or by the maternal uncle where that is the family custom. The elders bless the child with akshatas, and the ceremony concludes with harathi.',
   'One of the sixteen samskaras, Annaprasana blesses the child''s first meal of solid food, with prayers for good health, strength and nourishment.',
   60, 1500, 9,
   $j${
     "te": {
       "name": "అన్నప్రాశన",
       "deity": "శ్రీ గణపతి మరియు కులదైవం",
       "short_description": "చిన్నారికి మొదటిసారిగా అన్నం తినిపించే శుభ సంస్కారం — ఆరోగ్యం, పుష్టి కోసం ప్రార్థనలతో.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు సంకల్పంతో కార్యక్రమం ప్రారంభమై, కులదైవానికి ప్రార్థనలు జరుగుతాయి. నెయ్యితో చేసిన పరమాన్నాన్ని దేవునికి నైవేద్యంగా సమర్పించి, ఆ తర్వాత తండ్రి లేదా కుటుంబ ఆచారం ప్రకారం మేనమామ చిన్నారికి కొద్దిగా తినిపిస్తారు. పెద్దలు అక్షతలతో ఆశీర్వదించిన తర్వాత హారతితో కార్యక్రమం ముగుస్తుంది.",
       "significance": "షోడశ సంస్కారాలలో ఒకటైన అన్నప్రాశన, చిన్నారి మొదటి ఘనాహారాన్ని దైవానుగ్రహంతో ప్రారంభిస్తూ ఆరోగ్యం, బలం మరియు పుష్టి కోసం ప్రార్థించే సంస్కారం.",
       "occasions": ["ఆరవ నెల", "మొదటిసారి అన్నం తినిపించడం", "శుభ ముహూర్తం"]
     },
     "hi": {
       "name": "अन्नप्राशन",
       "deity": "भगवान गणपति और कुलदेवता",
       "short_description": "शिशु को पहली बार अन्न खिलाने का संस्कार — अच्छे स्वास्थ्य और पोषण की प्रार्थना के साथ।",
       "description": "गणपति पूजा, पुण्याहवाचन और संकल्प से आरंभ करके कुलदेवता की प्रार्थना की जाती है। घी से बनी खीर (परमान्न) भगवान को नैवेद्य के रूप में अर्पित की जाती है और फिर पिता, या परिवार की परंपरा के अनुसार मामा, शिशु को थोड़ी-सी खीर खिलाते हैं। बड़े-बुज़ुर्ग अक्षत से आशीर्वाद देते हैं और आरती के साथ संस्कार संपन्न होता है।",
       "significance": "सोलह संस्कारों में से एक, अन्नप्राशन शिशु के पहले ठोस आहार को आशीर्वाद देता है और उसके अच्छे स्वास्थ्य, बल और पोषण के लिए प्रार्थना की जाती है।",
       "occasions": ["शिशु का छठा महीना", "पहला अन्न", "शुभ मुहूर्त"]
     }
   }$j$),

  ('anjaneya-swamy-abhishekam', 'Anjaneya Swamy Abhishekam', 'श्री आञ्जनेय अभिषेकः', 'ceremonies',
   'Lord Hanuman (Sri Anjaneya Swamy)',
   array['Tuesdays', 'Saturdays', 'Hanuman Jayanthi', 'Courage & Protection'],
   'Panchamrutha abhishekam to Sri Anjaneya Swamy for courage, strength and protection.',
   'After Ganapathi pooja and Sankalpam, the Pandit performs abhishekam to Sri Anjaneya Swamy with water, milk, curd, honey, ghee and other sacred dravyas while chanting Vedic mantras and stotras. Sindhooram alankaram is done and the Lord is adorned with a garland of betel leaves, followed by ashtottara archana and the recitation of the Hanuman Chalisa. Naivedyam, mangala harathi and mantra pushpam conclude the seva.',
   'Sri Anjaneya Swamy is the embodiment of devotion, strength and courage; devotees offer this abhishekam seeking his protection and steadfastness in difficult times.',
   90, 2100, 10,
   $j${
     "te": {
       "name": "ఆంజనేయ స్వామి అభిషేకం",
       "deity": "శ్రీ ఆంజనేయ స్వామి (హనుమంతుడు)",
       "short_description": "ధైర్యం, బలం మరియు రక్షణ కోసం శ్రీ ఆంజనేయ స్వామికి పంచామృతాలతో చేసే అభిషేకం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు వేద మంత్రాలు, స్తోత్రాల నడుమ శ్రీ ఆంజనేయ స్వామికి జలం, పాలు, పెరుగు, తేనె, నెయ్యి మొదలైన పవిత్ర ద్రవ్యాలతో అభిషేకం చేస్తారు. సింధూర అలంకారం చేసి, తమలపాకుల మాలతో స్వామిని అలంకరించి, అష్టోత్తర శతనామార్చన మరియు హనుమాన్ చాలీసా పారాయణం చేస్తారు. నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో సేవ సంపూర్ణమవుతుంది.",
       "significance": "భక్తికి, బలానికి, ధైర్యానికి ప్రతిరూపమైన శ్రీ ఆంజనేయ స్వామి రక్షణను, కష్టాలలో స్థైర్యాన్ని కోరుతూ భక్తులు ఈ అభిషేకం చేయిస్తారు.",
       "occasions": ["మంగళవారం", "శనివారం", "హనుమజ్జయంతి", "ధైర్యం మరియు రక్షణ కోసం"]
     },
     "hi": {
       "name": "आंजनेय स्वामी (हनुमान) अभिषेक",
       "deity": "श्री हनुमान जी (आंजनेय स्वामी)",
       "short_description": "साहस, बल और रक्षा के लिए श्री हनुमान जी का पंचामृत अभिषेक।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी वैदिक मंत्रों और स्तोत्रों के साथ जल, दूध, दही, शहद, घी आदि पवित्र द्रव्यों से श्री हनुमान जी का अभिषेक करते हैं। सिंदूर अलंकार करके पान के पत्तों की माला से हनुमान जी का श्रृंगार किया जाता है, फिर अष्टोत्तर शतनामार्चन और हनुमान चालीसा का पाठ होता है। नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ सेवा संपन्न होती है।",
       "significance": "भक्ति, बल और साहस के प्रतीक श्री हनुमान जी से रक्षा और कठिनाइयों में धैर्य की कामना करते हुए भक्त यह अभिषेक करवाते हैं।",
       "occasions": ["मंगलवार", "शनिवार", "हनुमान जयंती", "साहस और रक्षा के लिए"]
     }
   }$j$),

  ('upanayanam', 'Upanayanam', 'उपनयनम्', 'ceremonies',
   'Goddess Gayatri (Savitr)',
   array['Sacred Thread Ceremony', 'Brahmopadesham', 'Auspicious Muhurtham'],
   'The sacred thread ceremony that initiates a boy into the Gayatri Mantra and Vedic learning.',
   'The ceremony begins with Ganapathi pooja, Punyahavachanam and Sankalpam, followed by the boy''s Matru Bhojanam with his mother. After the ritual bath, the boy is invested with the Yajnopaveetham (sacred thread), the mounji girdle and the danda, and the father imparts the Gayatri Mantra in Brahmopadesham. The boy then performs his first Samidadhanam (Agni karyam) and receives his first bhiksha from his mother, followed by the blessings of the elders.',
   'Upanayanam initiates a boy into Vedic study and the daily practice of Sandhyavandanam, marking the beginning of a disciplined spiritual life.',
   300, 11000, 11,
   $j${
     "te": {
       "name": "ఉపనయనం",
       "deity": "శ్రీ గాయత్రీ దేవి",
       "short_description": "బాలునికి యజ్ఞోపవీతం ధరింపజేసి గాయత్రీ మంత్రోపదేశం చేసే పవిత్ర సంస్కారం.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు సంకల్పంతో కార్యక్రమం ప్రారంభమై, బాలుడు తల్లితో కలిసి మాతృ భోజనం చేస్తాడు. మంగళ స్నానం తర్వాత బాలునికి యజ్ఞోపవీతం (జంధ్యం), మౌంజి మరియు దండం ధరింపజేసి, బ్రహ్మోపదేశంలో తండ్రి గాయత్రీ మంత్రాన్ని ఉపదేశిస్తారు. అనంతరం బాలుడు తొలి సమిధాధానం (అగ్నికార్యం) చేసి, తల్లి నుండి మొదటి భిక్ష స్వీకరించగా, పెద్దలు ఆశీర్వదిస్తారు.",
       "significance": "ఉపనయనం బాలుని వేదాధ్యయనానికి మరియు నిత్య సంధ్యావందనానికి అర్హుణ్ణి చేసే సంస్కారం; ఇది క్రమశిక్షణతో కూడిన ఆధ్యాత్మిక జీవితానికి నాంది.",
       "occasions": ["జంధ్యం / ఒడుగు", "బ్రహ్మోపదేశం", "శుభ ముహూర్తం"]
     },
     "hi": {
       "name": "उपनयन संस्कार",
       "deity": "माता गायत्री (सविता देव)",
       "short_description": "बालक को यज्ञोपवीत धारण कराकर गायत्री मंत्र और वैदिक अध्ययन में दीक्षित करने का पवित्र संस्कार।",
       "description": "गणपति पूजा, पुण्याहवाचन और संकल्प के साथ संस्कार आरंभ होता है और बालक अपनी माँ के साथ मातृ भोजन करता है। मंगल स्नान के बाद बालक को यज्ञोपवीत (जनेऊ), मौंजी मेखला और दंड धारण कराया जाता है और ब्रह्मोपदेश में पिता गायत्री मंत्र का उपदेश देते हैं। इसके बाद बालक पहला समिधाधान (अग्निकार्य) करता है, माँ से पहली भिक्षा लेता है और बड़े-बुज़ुर्ग उसे आशीर्वाद देते हैं।",
       "significance": "उपनयन बालक को वेद अध्ययन और नित्य संध्यावंदन का अधिकारी बनाने वाला संस्कार है, जो अनुशासित आध्यात्मिक जीवन का आरंभ है।",
       "occasions": ["जनेऊ संस्कार", "ब्रह्मोपदेश", "शुभ मुहूर्त"]
     }
   }$j$),

  ('guru-pooja', 'Guru Pooja', 'गुरु पूजनम्', 'ceremonies',
   'Sri Vedavyasa & the Guru Parampara',
   array['Guru Pournami (Vyasa Pournami)', 'Start of Studies', 'Gratitude to Teachers'],
   'Worship of the Guru in gratitude for knowledge and guidance, especially on Guru Pournami.',
   'After Ganapathi pooja and Sankalpam, the Pandit invokes Sri Vedavyasa and the Guru Parampara, or the image or padukas of one''s own Guru. Shodashopachara pooja is offered with flowers, akshatas and ashtottara archana, along with the chanting of the Guru Stotram. The pooja concludes with naivedyam, mangala harathi and respectful salutations to the Guru.',
   'The Guru is the one who removes the darkness of ignorance; this pooja expresses gratitude to the Guru and seeks blessings for knowledge and the right path.',
   60, 1500, 12,
   $j${
     "te": {
       "name": "గురుపూజ",
       "deity": "శ్రీ వేదవ్యాస మహర్షి మరియు గురు పరంపర",
       "short_description": "జ్ఞానాన్ని, మార్గదర్శనాన్ని ప్రసాదించిన గురువుకు కృతజ్ఞతతో, ముఖ్యంగా గురుపౌర్ణమి నాడు చేసే పూజ.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు శ్రీ వేదవ్యాస మహర్షిని, గురు పరంపరను లేదా తమ గురువుగారి చిత్రపటాన్ని లేదా పాదుకలను ఆవాహన చేస్తారు. పుష్పాలు, అక్షతలతో షోడశోపచార పూజ, అష్టోత్తర శతనామార్చన చేసి గురు స్తోత్రం పఠిస్తారు. నైవేద్యం, మంగళ హారతి మరియు గురువుకు వినమ్ర నమస్కారాలతో పూజ ముగుస్తుంది.",
       "significance": "అజ్ఞానమనే చీకటిని తొలగించేవాడే గురువు; గురువుకు కృతజ్ఞత తెలియజేస్తూ, జ్ఞానం మరియు సన్మార్గం కోసం ఆశీస్సులు కోరుతూ ఈ పూజ చేస్తారు.",
       "occasions": ["గురుపౌర్ణమి (వ్యాస పౌర్ణమి)", "విద్యారంభం", "గురువులకు కృతజ్ఞత"]
     },
     "hi": {
       "name": "गुरु पूजा",
       "deity": "श्री वेदव्यास और गुरु परंपरा",
       "short_description": "ज्ञान और मार्गदर्शन के लिए कृतज्ञता के साथ, विशेषकर गुरु पूर्णिमा पर की जाने वाली गुरु की पूजा।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी श्री वेदव्यास और गुरु परंपरा का, अथवा अपने गुरु के चित्र या पादुकाओं का आवाहन करते हैं। पुष्प और अक्षत से षोडशोपचार पूजा तथा अष्टोत्तर शतनामार्चन के साथ गुरु स्तोत्र का पाठ होता है। नैवेद्य, मंगल आरती और गुरु को विनम्र प्रणाम के साथ पूजा संपन्न होती है।",
       "significance": "गुरु वह हैं जो अज्ञान के अंधकार को दूर करते हैं; यह पूजा गुरु के प्रति कृतज्ञता प्रकट करती है और ज्ञान व सही मार्ग के लिए आशीर्वाद माँगती है।",
       "occasions": ["गुरु पूर्णिमा (व्यास पूर्णिमा)", "विद्यारंभ", "गुरुजनों के प्रति कृतज्ञता"]
     }
   }$j$),

  -- existing slug (from seed.sql): English text kept, name/category updated
  ('griha-pravesh', 'Gruhapravesam (Housewarming Ceremony)', 'गृहप्रवेशः', 'ceremonies',
   'Ganesha, Vastu Purusha & Lakshmi',
   array['Housewarming', 'New Home', 'Shifting Home'],
   'Sanctify and enter your new home with Ganapati puja, Vastu shanti and the milk-boiling ritual.',
   'The Gruhapravesam ceremony begins with Ganapati puja and Punyahavachana (purification), followed by Kalash sthapana, Navagraha puja and Vastu Purusha puja. The family enters with the Kalash, the lady of the house boils milk in a new vessel until it overflows — symbolising abundance — and a short havan concludes with Purnahuti and aarti.',
   'Performed on an auspicious muhurat, it is traditionally believed to purify the dwelling and invite prosperity, health and harmony for the family.',
   180, 5100, 13,
   $j${
     "te": {
       "name": "గృహప్రవేశం",
       "deity": "శ్రీ గణపతి, వాస్తు పురుషుడు మరియు శ్రీ మహాలక్ష్మి",
       "short_description": "గణపతి పూజ, వాస్తు శాంతి మరియు పాలు పొంగించే సంప్రదాయంతో మీ నూతన గృహాన్ని పవిత్రం చేసి ప్రవేశించండి.",
       "description": "గృహప్రవేశ కార్యక్రమం గణపతి పూజ మరియు పుణ్యాహవచనం (శుద్ధి)తో ప్రారంభమై, కలశ స్థాపన, నవగ్రహ పూజ మరియు వాస్తు పురుష పూజలతో కొనసాగుతుంది. కుటుంబ సభ్యులు కలశంతో గృహంలోకి ప్రవేశించగా, ఇంటి ఇల్లాలు కొత్త పాత్రలో పాలు పొంగిస్తారు — ఇది సమృద్ధికి సంకేతం. చిన్న హోమం, పూర్ణాహుతి మరియు హారతితో కార్యక్రమం ముగుస్తుంది.",
       "significance": "శుభ ముహూర్తంలో చేసే గృహప్రవేశం ఇంటిలోని ప్రతికూల శక్తులను తొలగించి, కుటుంబానికి సౌభాగ్యం, ఆరోగ్యం మరియు సామరస్యాన్ని ఆహ్వానిస్తుందని విశ్వాసం.",
       "occasions": ["గృహప్రవేశం", "నూతన గృహం", "ఇల్లు మారడం"]
     },
     "hi": {
       "name": "गृहप्रवेश",
       "deity": "भगवान गणेश, वास्तु पुरुष और माता लक्ष्मी",
       "short_description": "गणपति पूजा, वास्तु शांति और दूध उफ़नाने की रस्म के साथ अपने नए घर को पवित्र करके गृहप्रवेश करें।",
       "description": "गृहप्रवेश का आरंभ गणपति पूजा और पुण्याहवाचन (शुद्धि) से होता है, जिसके बाद कलश स्थापना, नवग्रह पूजा और वास्तु पुरुष पूजा की जाती है। परिवार कलश के साथ घर में प्रवेश करता है और गृहलक्ष्मी नए बर्तन में दूध उफ़नाती हैं — जो समृद्धि का प्रतीक है। एक छोटे हवन, पूर्णाहुति और आरती के साथ समारोह संपन्न होता है।",
       "significance": "मान्यता है कि शुभ मुहूर्त में किया गया गृहप्रवेश घर से नकारात्मक ऊर्जा को दूर करता है और परिवार में समृद्धि, स्वास्थ्य और सामंजस्य का आह्वान करता है।",
       "occasions": ["गृहप्रवेश", "नया घर", "घर बदलना"]
     }
   }$j$),

  ('homam', 'Homam (General)', 'होमः', 'ceremonies',
   'Deity as per Sankalpam (offered through Agni)',
   array['Birthday (Ayushya Homam)', 'Special Sankalpam', 'House Purification', 'Festivals'],
   'A Vedic fire ritual performed for the deity and purpose of your choice, such as Ayushya, Lakshmi or Mrutyunjaya Homam.',
   'After Ganapathi pooja, Punyahavachanam and a Sankalpam stating the purpose of the homam, the Pandit consecrates the sacred fire in the homa kundam (Agni pratishtha). The chosen deity is invoked and ahutis of ghee, samidhas and homa dravyas are offered with the corresponding mantras. The homam concludes with Purnahuti, mangala harathi, raksha and the distribution of prasadam.',
   'In a homam, Agni carries the offerings to the deity; it is performed to seek divine blessings for a specific sankalpam and to purify the home and the mind.',
   120, 3100, 14,
   $j${
     "te": {
       "name": "హోమం",
       "deity": "సంకల్పం ప్రకారం ఎంచుకున్న దేవత (అగ్నిదేవుని ద్వారా)",
       "short_description": "ఆయుష్య, లక్ష్మీ, మృత్యుంజయ వంటి మీరు ఎంచుకున్న దేవతకు, సంకల్పానికి అనుగుణంగా చేసే వైదిక హోమం.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు హోమ ఉద్దేశాన్ని తెలిపే సంకల్పం తర్వాత పురోహితులు హోమగుండంలో అగ్ని ప్రతిష్ఠ చేస్తారు. ఎంచుకున్న దేవతను ఆవాహన చేసి, సంబంధిత మంత్రాలతో నెయ్యి, సమిధలు మరియు హోమ ద్రవ్యాలను ఆహుతులుగా సమర్పిస్తారు. పూర్ణాహుతి, మంగళ హారతి, రక్ష మరియు ప్రసాద వితరణతో హోమం సంపూర్ణమవుతుంది.",
       "significance": "హోమంలో సమర్పించే ఆహుతులను అగ్నిదేవుడు దేవతలకు చేరుస్తాడు; ఒక ప్రత్యేక సంకల్పం కోసం దైవానుగ్రహాన్ని కోరుతూ, ఇంటిని మరియు మనస్సును పవిత్రం చేసుకోవడానికి హోమం చేస్తారు.",
       "occasions": ["పుట్టినరోజు (ఆయుష్య హోమం)", "ప్రత్యేక సంకల్పం", "గృహ శుద్ధి", "పండుగలు"]
     },
     "hi": {
       "name": "होम (सामान्य)",
       "deity": "संकल्प के अनुसार चुने गए देवता (अग्निदेव के माध्यम से)",
       "short_description": "आयुष्य, लक्ष्मी या मृत्युंजय जैसे आपके चुने हुए देवता और संकल्प के लिए किया जाने वाला वैदिक हवन।",
       "description": "गणपति पूजा, पुण्याहवाचन और होम के उद्देश्य को बताने वाले संकल्प के बाद पंडित जी हवन कुंड में अग्नि प्रतिष्ठा करते हैं। चुने हुए देवता का आवाहन करके संबंधित मंत्रों के साथ घी, समिधा और हवन सामग्री की आहुतियाँ दी जाती हैं। पूर्णाहुति, मंगल आरती, रक्षा-सूत्र और प्रसाद वितरण के साथ होम संपन्न होता है।",
       "significance": "होम में अग्निदेव आहुतियों को देवताओं तक पहुँचाते हैं; किसी विशेष संकल्प के लिए दैवी कृपा पाने तथा घर और मन की शुद्धि के लिए होम किया जाता है।",
       "occasions": ["जन्मदिन (आयुष्य होम)", "विशेष संकल्प", "गृह शुद्धि", "पर्व-त्योहार"]
     }
   }$j$),

  ('chandi-homam', 'Chandi Homam', 'चण्डी होमः', 'ceremonies',
   'Goddess Chandi (Durga)',
   array['Navaratri', 'Durgashtami', 'Fridays', 'Overcoming Obstacles'],
   'A grand homam to the Divine Mother with the chanting of the Devi Mahatmyam (Durga Saptashati).',
   'After Ganapathi pooja, Punyahavachanam and Kalasha sthapana, the Pandit invokes Goddess Chandi into the kalasham and the sacred fire. The Devi Mahatmyam (Durga Saptashati), the 700 verses from the Markandeya Purana, is recited with ahutis offered into the fire, and Kumari pooja and Suvasini pooja are performed as per tradition. The homam concludes with Purnahuti, mangala harathi and prasadam.',
   'Chandi Homam is one of the most revered worships of the Divine Mother; it is performed seeking her protection, the removal of obstacles and peace and well-being for the family.',
   300, 11000, 15,
   $j${
     "te": {
       "name": "చండీ హోమం",
       "deity": "శ్రీ చండీ దేవి (దుర్గా దేవి)",
       "short_description": "దేవీ మహాత్మ్యం (దుర్గా సప్తశతి) పారాయణంతో జగన్మాతకు చేసే మహా హోమం.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు కలశ స్థాపన తర్వాత పురోహితులు కలశంలో మరియు హోమాగ్నిలో శ్రీ చండీ దేవిని ఆవాహన చేస్తారు. మార్కండేయ పురాణంలోని ఏడు వందల శ్లోకాల దేవీ మహాత్మ్యం (దుర్గా సప్తశతి) పఠిస్తూ హోమాగ్నిలో ఆహుతులు సమర్పిస్తారు; సంప్రదాయం ప్రకారం కుమారీ పూజ మరియు సువాసినీ పూజ కూడా జరుగుతాయి. పూర్ణాహుతి, మంగళ హారతి మరియు ప్రసాద వితరణతో హోమం సంపూర్ణమవుతుంది.",
       "significance": "జగన్మాత ఆరాధనలలో అత్యంత విశిష్టమైన చండీ హోమాన్ని అమ్మవారి రక్షణ, విఘ్న నివారణ మరియు కుటుంబ శాంతి, క్షేమం కోసం చేస్తారు.",
       "occasions": ["నవరాత్రులు", "దుర్గాష్టమి", "శుక్రవారం", "విఘ్న నివారణ"]
     },
     "hi": {
       "name": "चंडी होम",
       "deity": "माँ चंडी (दुर्गा)",
       "short_description": "देवी माहात्म्य (दुर्गा सप्तशती) के पाठ के साथ जगन्माता का भव्य हवन।",
       "description": "गणपति पूजा, पुण्याहवाचन और कलश स्थापना के बाद पंडित जी कलश और यज्ञाग्नि में माँ चंडी का आवाहन करते हैं। मार्कंडेय पुराण के सात सौ श्लोकों वाले देवी माहात्म्य (दुर्गा सप्तशती) का पाठ करते हुए अग्नि में आहुतियाँ दी जाती हैं, और परंपरा के अनुसार कुमारी पूजा व सुवासिनी पूजा भी होती है। पूर्णाहुति, मंगल आरती और प्रसाद के साथ होम संपन्न होता है।",
       "significance": "चंडी होम जगन्माता की सबसे प्रतिष्ठित उपासनाओं में से एक है; यह माँ की रक्षा, विघ्नों के निवारण और परिवार की शांति व कल्याण की कामना से किया जाता है।",
       "occasions": ["नवरात्रि", "दुर्गाष्टमी", "शुक्रवार", "विघ्न निवारण"]
     }
   }$j$),

  ('srinivasa-kalyanam', 'Srinivasa Kalyanam', 'श्रीनिवास कल्याणम्', 'ceremonies',
   'Lord Srinivasa (Venkateswara) with Sridevi & Bhudevi',
   array['Family Celebrations', 'Prayer for Marriage', 'Community Seva', 'Anniversaries'],
   'The celestial wedding of Lord Venkateswara with Sridevi and Bhudevi, performed with Vedic rites and devotion.',
   'The Pandit begins with Vishwaksena aradhana and Punyahavachanam, then performs Raksha bandhanam for the utsava murthis of Lord Srinivasa with Sridevi and Bhudevi. The celestial wedding follows the traditional order of Kanyadanam, Mangalya dharanam and the joyous Talambralu, amid Vedic chanting and auspicious music. The kalyanam concludes with mangala harathi, mantra pushpam and the distribution of prasadam to all devotees.',
   'Witnessing the Kalyanam of Lord Venkateswara is considered highly auspicious; families arrange it as an offering of devotion and gratitude, seeking blessings for marriage, harmony and well-being.',
   240, 15000, 16,
   $j${
     "te": {
       "name": "శ్రీనివాస కళ్యాణం",
       "deity": "శ్రీదేవి భూదేవి సమేత శ్రీ వేంకటేశ్వర స్వామి (శ్రీనివాసుడు)",
       "short_description": "శ్రీదేవి, భూదేవి సమేత శ్రీ వేంకటేశ్వర స్వామి వారి దివ్య కళ్యాణోత్సవం — వైదిక విధానంలో, భక్తిశ్రద్ధలతో.",
       "description": "పురోహితులు విష్వక్సేన ఆరాధన మరియు పుణ్యాహవచనంతో ప్రారంభించి, శ్రీదేవి భూదేవి సమేత శ్రీనివాసుని ఉత్సవ మూర్తులకు రక్షాబంధనం చేస్తారు. వేద మంత్రాలు, మంగళ వాద్యాల నడుమ కన్యాదానం, మాంగల్య ధారణ మరియు తలంబ్రాలతో సంప్రదాయ క్రమంలో కళ్యాణం జరుగుతుంది. మంగళ హారతి, మంత్రపుష్పం మరియు భక్తులందరికీ ప్రసాద వితరణతో కళ్యాణోత్సవం సంపూర్ణమవుతుంది.",
       "significance": "శ్రీనివాస కళ్యాణాన్ని దర్శించడం ఎంతో పుణ్యప్రదమని భక్తుల విశ్వాసం; భక్తి, కృతజ్ఞతలతో కుటుంబాలు ఈ కళ్యాణాన్ని జరిపిస్తూ వివాహం, దాంపత్య సామరస్యం మరియు క్షేమం కోసం స్వామివారి ఆశీస్సులు కోరుకుంటారు.",
       "occasions": ["కుటుంబ వేడుకలు", "వివాహ ప్రాప్తి కోసం", "సామూహిక సేవ", "వార్షికోత్సవాలు"]
     },
     "hi": {
       "name": "श्रीनिवास कल्याणम्",
       "deity": "श्रीदेवी और भूदेवी सहित भगवान श्रीनिवास (वेंकटेश्वर)",
       "short_description": "श्रीदेवी और भूदेवी के साथ भगवान वेंकटेश्वर का दिव्य विवाहोत्सव, वैदिक विधि और भक्ति के साथ।",
       "description": "पंडित जी विष्वक्सेन आराधना और पुण्याहवाचन से आरंभ करके श्रीदेवी-भूदेवी सहित भगवान श्रीनिवास की उत्सव मूर्तियों का रक्षाबंधन करते हैं। वैदिक मंत्रों और मंगल वाद्यों के बीच कन्यादान, मांगल्य धारण और तलंब्रालु (मंगल अक्षत वर्षा) के पारंपरिक क्रम में कल्याणोत्सव होता है। मंगल आरती, मंत्रपुष्प और सभी भक्तों को प्रसाद वितरण के साथ उत्सव संपन्न होता है।",
       "significance": "श्रीनिवास कल्याण के दर्शन को अत्यंत पुण्यदायी माना जाता है; परिवार भक्ति और कृतज्ञता से यह कल्याणोत्सव करवाते हैं और विवाह, दांपत्य सुख व कल्याण के लिए भगवान का आशीर्वाद माँगते हैं।",
       "occasions": ["पारिवारिक उत्सव", "विवाह की कामना", "सामूहिक सेवा", "वर्षगाँठ"]
     }
   }$j$),

  ('kalyanam', 'Kalyanam (Deity Wedding)', 'कल्याणोत्सवम्', 'ceremonies',
   'Divine Couple of Your Choice (e.g. Sita Rama, Lakshmi Narasimha)',
   array['Sri Rama Navami', 'Temple & Community Festivals', 'Prayer for Marriage', 'Family Celebrations'],
   'The celestial wedding of a divine couple such as Sri Sita Rama or Sri Lakshmi Narasimha, celebrated with Vedic rites.',
   'The Pandit begins with Ganapathi pooja or Vishwaksena aradhana and Punyahavachanam, then performs Raksha bandhanam for the utsava murthis of the chosen divine couple. The kalyanam follows the traditional order of Kanyadanam, Mangalya dharanam and Talambralu, amid Vedic chanting and devotional songs. It concludes with mangala harathi, mantra pushpam and the distribution of prasadam.',
   'A deity kalyanam celebrates the eternal union of the Lord and his divine consort; devotees arrange it as an offering of joy and devotion, seeking blessings for marriage, harmony and the family''s well-being.',
   240, 11000, 17,
   $j${
     "te": {
       "name": "కళ్యాణం",
       "deity": "మీరు ఎంచుకున్న దివ్య దంపతులు (ఉదా: సీతారాములు, లక్ష్మీనరసింహులు)",
       "short_description": "శ్రీ సీతారాములు లేదా శ్రీ లక్ష్మీనరసింహుల వంటి దివ్య దంపతులకు వైదిక విధానంలో జరిపే కళ్యాణోత్సవం.",
       "description": "పురోహితులు గణపతి పూజ లేదా విష్వక్సేన ఆరాధన మరియు పుణ్యాహవచనంతో ప్రారంభించి, ఎంచుకున్న దివ్య దంపతుల ఉత్సవ మూర్తులకు రక్షాబంధనం చేస్తారు. వేద మంత్రాలు, భక్తి గీతాల నడుమ కన్యాదానం, మాంగల్య ధారణ మరియు తలంబ్రాలతో సంప్రదాయ క్రమంలో కళ్యాణం జరుగుతుంది. మంగళ హారతి, మంత్రపుష్పం మరియు ప్రసాద వితరణతో కళ్యాణోత్సవం ముగుస్తుంది.",
       "significance": "స్వామివారు, అమ్మవారి శాశ్వత దివ్య బంధాన్ని వేడుకగా జరుపుకునే ఈ కళ్యాణాన్ని భక్తులు ఆనందంతో, భక్తితో జరిపిస్తూ వివాహం, దాంపత్య సామరస్యం మరియు కుటుంబ క్షేమం కోసం ఆశీస్సులు కోరుకుంటారు.",
       "occasions": ["శ్రీరామనవమి", "ఆలయ / సామూహిక ఉత్సవాలు", "వివాహ ప్రాప్తి కోసం", "కుటుంబ వేడుకలు"]
     },
     "hi": {
       "name": "कल्याणोत्सव (देव विवाह)",
       "deity": "आपके चुने हुए दिव्य दंपती (जैसे सीता-राम, लक्ष्मी-नरसिंह)",
       "short_description": "श्री सीता-राम या श्री लक्ष्मी-नरसिंह जैसे दिव्य दंपती का वैदिक विधि से कल्याणोत्सव।",
       "description": "पंडित जी गणपति पूजा या विष्वक्सेन आराधना और पुण्याहवाचन से आरंभ करके चुने हुए दिव्य दंपती की उत्सव मूर्तियों का रक्षाबंधन करते हैं। वैदिक मंत्रों और भजनों के बीच कन्यादान, मांगल्य धारण और तलंब्रालु (मंगल अक्षत वर्षा) के पारंपरिक क्रम में कल्याण संपन्न होता है। मंगल आरती, मंत्रपुष्प और प्रसाद वितरण के साथ उत्सव पूर्ण होता है।",
       "significance": "देव कल्याणोत्सव भगवान और उनकी दिव्य शक्ति के शाश्वत मिलन का उत्सव है; भक्त इसे आनंद और भक्ति से करवाते हैं और विवाह, सामंजस्य व परिवार के कल्याण के लिए आशीर्वाद माँगते हैं।",
       "occasions": ["श्री राम नवमी", "मंदिर / सामूहिक उत्सव", "विवाह की कामना", "पारिवारिक उत्सव"]
     }
   }$j$),

  ('vivaham', 'Vivaham (Marriage Ceremony)', 'विवाहः', 'ceremonies',
   'Lord Ganapathi, Goddess Gowri & Agni Deva (as witness)',
   array['Wedding', 'Auspicious Muhurtham', 'Traditional Telugu Marriage'],
   'The complete traditional Telugu wedding, from Snathakam and Kanyadanam to Mangalya dharanam, Talambralu and Saptapadi.',
   'The ceremonies begin with Ganapathi pooja and Punyahavachanam, followed by the groom''s Snathakam and Kasi Yatra, while the bride worships Goddess Gowri. Kanyadanam is performed, and at the muhurtham Jeelakarra-Bellam is placed on the couple''s heads, followed by Mangalya dharanam, the tying of the sacred mangala sutram. The couple then exchange Talambralu, the Brahmamudi is tied and they take the seven steps of Saptapadi before the sacred fire, concluding with Arundhati nakshatra darshanam and the blessings of the elders.',
   'Vivaham is the foundational samskara of grihastha life, in which the couple vow before Agni to walk together in dharma, love and mutual respect.',
   360, 21000, 18,
   $j${
     "te": {
       "name": "వివాహం",
       "deity": "శ్రీ గణపతి, గౌరీ దేవి మరియు అగ్నిదేవుడు (సాక్షిగా)",
       "short_description": "స్నాతకం, కన్యాదానం నుండి మాంగల్య ధారణ, తలంబ్రాలు మరియు సప్తపది వరకు సంపూర్ణ సాంప్రదాయ తెలుగు వివాహం.",
       "description": "గణపతి పూజ మరియు పుణ్యాహవచనంతో ప్రారంభమై, వరుడికి స్నాతకం, కాశీయాత్ర జరుగుతాయి; వధువు గౌరీ పూజ చేస్తుంది. కన్యాదానం తర్వాత శుభ ముహూర్తంలో వధూవరుల శిరస్సులపై జీలకర్ర బెల్లం ఉంచి, మాంగల్య ధారణ జరుగుతుంది. అనంతరం తలంబ్రాలు, బ్రహ్మముడి, అగ్నిసాక్షిగా సప్తపది జరిగి, అరుంధతీ నక్షత్ర దర్శనం మరియు పెద్దల ఆశీర్వచనాలతో వివాహం సంపూర్ణమవుతుంది.",
       "significance": "గృహస్థాశ్రమానికి పునాది అయిన వివాహ సంస్కారంలో దంపతులు అగ్నిసాక్షిగా ధర్మం, ప్రేమ మరియు పరస్పర గౌరవంతో కలిసి జీవిస్తామని ప్రతిజ్ఞ చేస్తారు.",
       "occasions": ["వివాహం", "శుభ ముహూర్తం", "సాంప్రదాయ తెలుగు పెళ్లి"]
     },
     "hi": {
       "name": "विवाह संस्कार",
       "deity": "भगवान गणपति, माता गौरी और अग्निदेव (साक्षी रूप में)",
       "short_description": "स्नातक और कन्यादान से लेकर मांगल्य धारण, तलंब्रालु और सप्तपदी तक संपूर्ण पारंपरिक तेलुगु विवाह।",
       "description": "विवाह का आरंभ गणपति पूजा और पुण्याहवाचन से होता है, फिर वर का स्नातक और काशी यात्रा होती है, जबकि वधू माता गौरी की पूजा करती है। कन्यादान के बाद शुभ मुहूर्त पर वर-वधू के सिर पर जीरा-गुड़ (जीलकर्रा बेल्लम) रखा जाता है और फिर मांगल्य धारण, यानी पवित्र मंगलसूत्र बाँधा जाता है। इसके बाद तलंब्रालु, ब्रह्मगाँठ और अग्नि के सामने सप्तपदी होती है, और अरुंधती नक्षत्र दर्शन तथा बड़ों के आशीर्वाद के साथ विवाह संपन्न होता है।",
       "significance": "विवाह गृहस्थ जीवन का आधारभूत संस्कार है, जिसमें दंपती अग्नि को साक्षी मानकर धर्म, प्रेम और परस्पर सम्मान के साथ जीवन बिताने का वचन लेते हैं।",
       "occasions": ["विवाह", "शुभ मुहूर्त", "पारंपरिक तेलुगु विवाह"]
     }
   }$j$),

  ('parvathi-parameswara-kalyanam', 'Parvathi Parameswara Kalyanam', 'पार्वती परमेश्वर कल्याणम्', 'ceremonies',
   'Lord Shiva & Goddess Parvathi',
   array['Maha Shivaratri', 'Karthika Masam', 'Prayer for Marriage', 'Family Celebrations'],
   'The divine wedding of Lord Parameswara and Goddess Parvathi, celebrated with Vedic rites.',
   'After Ganapathi pooja and Punyahavachanam, the Pandit performs Raksha bandhanam for the utsava murthis of Lord Shiva and Goddess Parvathi. The kalyanam proceeds in the traditional order of Kanyadanam, Mangalya dharanam and Talambralu, amid Vedic chanting and devotional songs. It concludes with mangala harathi, mantra pushpam and the distribution of prasadam.',
   'The marriage of Shiva and Parvathi is revered as the ideal of devotion and togetherness; families arrange it seeking blessings for marriage, marital harmony and the welfare of the household.',
   240, 11000, 19,
   $j${
     "te": {
       "name": "పార్వతీ పరమేశ్వర కళ్యాణం",
       "deity": "పార్వతీ పరమేశ్వరులు",
       "short_description": "శ్రీ పార్వతీ పరమేశ్వరుల దివ్య కళ్యాణోత్సవం — వైదిక విధానంలో, భక్తిశ్రద్ధలతో.",
       "description": "గణపతి పూజ మరియు పుణ్యాహవచనం తర్వాత పురోహితులు పార్వతీ పరమేశ్వరుల ఉత్సవ మూర్తులకు రక్షాబంధనం చేస్తారు. వేద మంత్రాలు, భక్తి గీతాల నడుమ కన్యాదానం, మాంగల్య ధారణ మరియు తలంబ్రాలతో సంప్రదాయ క్రమంలో కళ్యాణం జరుగుతుంది. మంగళ హారతి, మంత్రపుష్పం మరియు ప్రసాద వితరణతో కళ్యాణోత్సవం సంపూర్ణమవుతుంది.",
       "significance": "భక్తికి, అన్యోన్యతకు ఆదర్శమైన పార్వతీ పరమేశ్వరుల కళ్యాణాన్ని జరిపిస్తూ కుటుంబాలు వివాహం, దాంపత్య సామరస్యం మరియు గృహ క్షేమం కోసం ఆశీస్సులు కోరుకుంటాయి.",
       "occasions": ["మహా శివరాత్రి", "కార్తీక మాసం", "వివాహ ప్రాప్తి కోసం", "కుటుంబ వేడుకలు"]
     },
     "hi": {
       "name": "पार्वती परमेश्वर कल्याणम्",
       "deity": "भगवान शिव और माता पार्वती",
       "short_description": "भगवान परमेश्वर और माता पार्वती का दिव्य विवाहोत्सव, वैदिक विधि से।",
       "description": "गणपति पूजा और पुण्याहवाचन के बाद पंडित जी भगवान शिव और माता पार्वती की उत्सव मूर्तियों का रक्षाबंधन करते हैं। वैदिक मंत्रों और भजनों के बीच कन्यादान, मांगल्य धारण और तलंब्रालु के पारंपरिक क्रम में कल्याण होता है। मंगल आरती, मंत्रपुष्प और प्रसाद वितरण के साथ उत्सव संपन्न होता है।",
       "significance": "शिव-पार्वती का विवाह भक्ति और अटूट साथ का आदर्श माना जाता है; परिवार विवाह, दांपत्य सामंजस्य और घर के कल्याण के लिए आशीर्वाद की कामना से यह कल्याणोत्सव करवाते हैं।",
       "occasions": ["महाशिवरात्रि", "कार्तिक मास", "विवाह की कामना", "पारिवारिक उत्सव"]
     }
   }$j$),

  ('nakshatra-shanti', 'Nakshatra Shanti', 'नक्षत्र शान्तिः', 'ceremonies',
   'Presiding Deity of the Birth Star (Nakshatra Devata)',
   array['Moola / Ashlesha / Jyeshtha Birth', 'Janma Nakshatra Day', 'Birthday', 'Birth Star Dosha'],
   'A shanti rite for one''s birth star, traditionally performed for births in stars such as Moola, Ashlesha or Jyeshtha.',
   'After Ganapathi pooja, Punyahavachanam and a Sankalpam with the person''s name and birth star, the Pandit installs a Kalasham and invokes the presiding deity of the nakshatra along with the Navagrahas. The mantras of the star''s adhidevata and the Nakshatra Suktam are chanted, and a homam is performed with the prescribed samidhas and ahutis. The shanti concludes with Purnahuti, sprinkling of the kalasha water on the family, harathi and dana.',
   'Nakshatra Shanti seeks to pacify unfavourable influences associated with the birth star and to invoke the blessings of its presiding deity for health and peace.',
   150, 3100, 20,
   $j${
     "te": {
       "name": "నక్షత్ర శాంతి",
       "deity": "జన్మ నక్షత్ర అధిదేవత",
       "short_description": "జన్మ నక్షత్రానికి చేసే శాంతి కర్మ — ముఖ్యంగా మూల, ఆశ్లేష, జ్యేష్ఠ వంటి నక్షత్రాలలో జన్మించిన వారికి సంప్రదాయంగా చేస్తారు.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు వ్యక్తి పేరు, జన్మ నక్షత్రంతో సంకల్పం తర్వాత పురోహితులు కలశాన్ని స్థాపించి నక్షత్ర అధిదేవతను, నవగ్రహాలను ఆవాహన చేస్తారు. నక్షత్ర అధిదేవత మంత్రాలు మరియు నక్షత్ర సూక్తం పఠిస్తూ, నిర్దేశిత సమిధలు, ఆహుతులతో హోమం చేస్తారు. పూర్ణాహుతి, కుటుంబ సభ్యులపై కలశ జల ప్రోక్షణ, హారతి మరియు దానంతో శాంతి సంపూర్ణమవుతుంది.",
       "significance": "జన్మ నక్షత్రానికి సంబంధించిన ప్రతికూల ప్రభావాలు శాంతించాలని, నక్షత్ర అధిదేవత అనుగ్రహంతో ఆరోగ్యం, శాంతి కలగాలని ప్రార్థిస్తూ ఈ శాంతి చేస్తారు.",
       "occasions": ["మూల / ఆశ్లేష / జ్యేష్ఠ నక్షత్ర జననం", "జన్మ నక్షత్రం రోజు", "పుట్టినరోజు", "నక్షత్ర దోషం"]
     },
     "hi": {
       "name": "नक्षत्र शांति",
       "deity": "जन्म नक्षत्र के अधिदेवता",
       "short_description": "जन्म नक्षत्र की शांति का कर्म — परंपरागत रूप से मूल, आश्लेषा या ज्येष्ठा जैसे नक्षत्रों में जन्म होने पर किया जाता है।",
       "description": "गणपति पूजा, पुण्याहवाचन और व्यक्ति के नाम व जन्म नक्षत्र के साथ संकल्प के बाद पंडित जी कलश स्थापित करके नक्षत्र के अधिदेवता और नवग्रहों का आवाहन करते हैं। नक्षत्र अधिदेवता के मंत्रों और नक्षत्र सूक्त का पाठ करते हुए निर्धारित समिधा और आहुतियों से हवन किया जाता है। पूर्णाहुति, परिवार पर कलश जल के प्रोक्षण, आरती और दान के साथ शांति कर्म संपन्न होता है।",
       "significance": "नक्षत्र शांति जन्म नक्षत्र से जुड़े प्रतिकूल प्रभावों की शांति और उसके अधिदेवता की कृपा से स्वास्थ्य व शांति की कामना से की जाती है।",
       "occasions": ["मूल / आश्लेषा / ज्येष्ठा में जन्म", "जन्म नक्षत्र का दिन", "जन्मदिन", "नक्षत्र दोष"]
     }
   }$j$),

  -- existing slug (from seed.sql): English text kept, name/category updated
  ('navagraha-shanti', 'Navagraha Pooja', 'नवग्रह पूजनम्', 'ceremonies',
   'The Nine Grahas',
   array['Graha Dosha', 'Shani Sade Sati', 'Birthday', 'Before Major Decisions'],
   'Pacify all nine planets with graha-specific grains, cloth, samidha and a Navagraha homam.',
   'Each of the nine grahas — Surya, Chandra, Mangala, Budha, Guru, Shukra, Shani, Rahu and Ketu — is invoked on a Navagraha mandala with its own dhanya, coloured cloth and flower. The Pandit chants the Navagraha mantras and performs a homam with the specific samidha of each graha, concluding with Purnahuti and dana.',
   'Devotees perform it seeking relief from unfavourable planetary influences in their horoscope and the obstacles believed to arise from them.',
   180, 6100, 21,
   $j${
     "te": {
       "name": "నవగ్రహ పూజ",
       "deity": "నవగ్రహాలు",
       "short_description": "ప్రతి గ్రహానికి సంబంధించిన ధాన్యం, వస్త్రం, సమిధలు మరియు నవగ్రహ హోమంతో తొమ్మిది గ్రహాలను శాంతింపజేసే పూజ.",
       "description": "సూర్యుడు, చంద్రుడు, కుజుడు, బుధుడు, గురువు, శుక్రుడు, శని, రాహువు మరియు కేతువు — ఈ తొమ్మిది గ్రహాలను నవగ్రహ మండలంపై వాటి వాటి ధాన్యం, రంగు వస్త్రం మరియు పుష్పాలతో ఆవాహన చేస్తారు. పురోహితులు నవగ్రహ మంత్రాలు పఠిస్తూ, ప్రతి గ్రహానికి నిర్దేశించిన సమిధలతో హోమం చేస్తారు; పూర్ణాహుతి మరియు దానంతో పూజ ముగుస్తుంది.",
       "significance": "జాతకంలోని ప్రతికూల గ్రహ ప్రభావాలను సమతుల్యం చేసి, ఆరోగ్యం, ఉద్యోగం, వివాహం మరియు ఆర్థిక విషయాలలో ఆటంకాలు తొలగాలని ప్రార్థిస్తూ ఈ పూజ చేస్తారు.",
       "occasions": ["గ్రహ దోషం", "ఏలినాటి శని", "పుట్టినరోజు", "ముఖ్య నిర్ణయాలకు ముందు"]
     },
     "hi": {
       "name": "नवग्रह पूजा",
       "deity": "नवग्रह",
       "short_description": "प्रत्येक ग्रह के धान्य, वस्त्र, समिधा और नवग्रह हवन से नौ ग्रहों की शांति।",
       "description": "सूर्य, चंद्र, मंगल, बुध, गुरु, शुक्र, शनि, राहु और केतु — इन नौ ग्रहों का नवग्रह मंडल पर उनके अपने धान्य, रंगीन वस्त्र और पुष्प के साथ आवाहन किया जाता है। पंडित जी नवग्रह मंत्रों का जाप करते हुए प्रत्येक ग्रह की विशिष्ट समिधा से हवन करते हैं, और पूर्णाहुति व दान के साथ पूजा संपन्न होती है।",
       "significance": "कुंडली में प्रतिकूल ग्रह प्रभावों को संतुलित करने और स्वास्थ्य, करियर, विवाह व धन से जुड़ी बाधाओं के निवारण की प्रार्थना के साथ यह पूजा की जाती है।",
       "occasions": ["ग्रह दोष", "शनि साढ़े साती", "जन्मदिन", "महत्वपूर्ण निर्णयों से पहले"]
     }
   }$j$),

  ('namakaranam', 'Namakaranam', 'नामकरणम्', 'ceremonies',
   'Lord Ganapathi & the Family Deity',
   array['11th or 21st Day After Birth', 'Barasala', 'Naming Ceremony'],
   'The naming ceremony of a newborn, blessing the child with a meaningful name.',
   'The ceremony begins with Ganapathi pooja and Punyahavachanam to purify the home after the birth. With a Sankalpam, the Pandit offers prayers to the family deity and the Navagrahas, and the father whispers the chosen name into the child''s right ear and writes it on a plate of rice. The elders bless the child with akshatas, and where it is the family custom, the child is placed in the cradle with traditional songs (Barasala).',
   'One of the sixteen samskaras, Namakaranam gives the child an auspicious name, seeking blessings for a long, healthy and virtuous life.',
   60, 1500, 22,
   $j${
     "te": {
       "name": "నామకరణం",
       "deity": "శ్రీ గణపతి మరియు కులదైవం",
       "short_description": "నవజాత శిశువుకు అర్థవంతమైన పేరు పెట్టి ఆశీర్వదించే నామకరణ సంస్కారం.",
       "description": "పురిటి తర్వాత ఇంటిని పవిత్రం చేయడానికి గణపతి పూజ మరియు పుణ్యాహవచనంతో కార్యక్రమం ప్రారంభమవుతుంది. సంకల్పం తర్వాత పురోహితులు కులదైవానికి, నవగ్రహాలకు ప్రార్థనలు చేయగా, తండ్రి ఎంచుకున్న పేరును శిశువు కుడి చెవిలో మెల్లగా చెప్పి, పళ్ళెంలోని బియ్యంపై రాస్తారు. పెద్దలు అక్షతలతో ఆశీర్వదిస్తారు; కుటుంబ ఆచారం ఉంటే బారసాల సందర్భంగా పాటలతో శిశువును ఊయలలో వేస్తారు.",
       "significance": "షోడశ సంస్కారాలలో ఒకటైన నామకరణం శిశువుకు శుభప్రదమైన పేరును ఇచ్చి, దీర్ఘాయుష్షు, ఆరోగ్యం మరియు సద్గుణాల కోసం ఆశీస్సులు కోరే సంస్కారం.",
       "occasions": ["పుట్టిన 11వ లేదా 21వ రోజు", "బారసాల", "నామకరణ మహోత్సవం"]
     },
     "hi": {
       "name": "नामकरण संस्कार",
       "deity": "भगवान गणपति और कुलदेवता",
       "short_description": "नवजात शिशु को सार्थक नाम देकर आशीर्वाद देने का नामकरण संस्कार।",
       "description": "जन्म के बाद घर की शुद्धि के लिए गणपति पूजा और पुण्याहवाचन से संस्कार आरंभ होता है। संकल्प के बाद पंडित जी कुलदेवता और नवग्रहों की प्रार्थना करते हैं, और पिता चुना हुआ नाम शिशु के दाहिने कान में धीरे से कहकर थाली में फैले चावल पर लिखते हैं। बड़े-बुज़ुर्ग अक्षत से आशीर्वाद देते हैं, और जहाँ परिवार की परंपरा हो वहाँ मंगल गीतों के साथ शिशु को पालने में लिटाया जाता है (बारसाला)।",
       "significance": "सोलह संस्कारों में से एक, नामकरण शिशु को शुभ नाम देता है और उसके दीर्घ, स्वस्थ और सद्गुणी जीवन के लिए आशीर्वाद माँगता है।",
       "occasions": ["जन्म के 11वें या 21वें दिन", "बारसाला (पालना रस्म)", "नामकरण संस्कार"]
     }
   }$j$),

  ('nischitartham', 'Nischitartham (Engagement Ceremony)', 'वाग्दानम्', 'ceremonies',
   'Lord Ganapathi',
   array['Engagement', 'Fixing the Wedding Muhurtham', 'Lagna Patrika'],
   'The formal engagement ceremony in which two families confirm the alliance and fix the wedding muhurtham.',
   'The Pandit begins with Ganapathi pooja and a Sankalpam on behalf of both families. The Lagna Patrika fixing the wedding muhurtham is written and read aloud, and the families exchange tamboolam, new clothes and gifts as a mark of their mutual commitment. Where customary, the bride and groom exchange rings, and the ceremony concludes with harathi and the blessings of the elders.',
   'Nischitartham formally seals the alliance between two families before God and the elders, seeking blessings for a smooth and auspicious wedding.',
   120, 5100, 23,
   $j${
     "te": {
       "name": "నిశ్చితార్థం",
       "deity": "శ్రీ గణపతి",
       "short_description": "రెండు కుటుంబాలు సంబంధాన్ని ఖాయం చేసుకుని, వివాహ ముహూర్తాన్ని నిర్ణయించుకునే నిశ్చితార్థ వేడుక.",
       "description": "పురోహితులు గణపతి పూజ మరియు రెండు కుటుంబాల తరఫున సంకల్పంతో ప్రారంభిస్తారు. వివాహ ముహూర్తాన్ని నిర్ణయించే లగ్న పత్రికను రాసి అందరి సమక్షంలో చదువుతారు; పరస్పర అంగీకారానికి గుర్తుగా కుటుంబాలు తాంబూలాలు, కొత్త బట్టలు మరియు కానుకలు ఇచ్చిపుచ్చుకుంటాయి. ఆచారం ఉన్నచోట వధూవరులు ఉంగరాలు మార్చుకుంటారు; హారతి మరియు పెద్దల ఆశీర్వచనాలతో వేడుక ముగుస్తుంది.",
       "significance": "దేవుని మరియు పెద్దల సాక్షిగా రెండు కుటుంబాల బంధాన్ని నిశ్చయం చేసే నిశ్చితార్థం, వివాహం నిర్విఘ్నంగా, శుభప్రదంగా జరగాలని ఆశీస్సులు కోరుతుంది.",
       "occasions": ["నిశ్చితార్థం", "పెళ్లి ముహూర్తం నిర్ణయం", "లగ్న పత్రిక"]
     },
     "hi": {
       "name": "निश्चितार्थ (सगाई)",
       "deity": "भगवान गणपति",
       "short_description": "सगाई का औपचारिक समारोह, जिसमें दोनों परिवार रिश्ता पक्का करके विवाह का मुहूर्त तय करते हैं।",
       "description": "पंडित जी गणपति पूजा और दोनों परिवारों की ओर से संकल्प के साथ आरंभ करते हैं। विवाह मुहूर्त निश्चित करने वाली लग्न पत्रिका लिखकर सबके सामने पढ़ी जाती है, और आपसी स्वीकृति के प्रतीक के रूप में परिवार तांबूल, नए वस्त्र और उपहारों का आदान-प्रदान करते हैं। जहाँ परंपरा हो वहाँ वर-वधू अंगूठियाँ बदलते हैं, और आरती व बड़ों के आशीर्वाद के साथ समारोह संपन्न होता है।",
       "significance": "निश्चितार्थ ईश्वर और बड़ों की साक्षी में दो परिवारों के संबंध को पक्का करता है और निर्विघ्न व शुभ विवाह के लिए आशीर्वाद माँगता है।",
       "occasions": ["सगाई", "विवाह मुहूर्त तय करना", "लग्न पत्रिका"]
     }
   }$j$),

  ('punyahavachanam', 'Punyahavachanam', 'पुण्याहवाचनम्', 'ceremonies',
   'Lord Varuna & Lord Ganapathi',
   array['After Childbirth', 'Before Auspicious Rites', 'House Purification', 'New Vehicle'],
   'The Vedic purification rite that sanctifies people and places, performed before auspicious rites and after periods of ritual impurity.',
   'After Ganapathi pooja and Sankalpam, the Pandit sets up a Kalasham of water and invokes Lord Varuna and the sacred rivers into it. The Punyahavachana mantras are chanted, invoking auspiciousness, well-being and prosperity for the day and the place. The sanctified water is then sprinkled (prokshana) on the family and throughout the house, and the rite concludes with harathi.',
   'Punyahavachanam purifies the home and the family; it is traditionally performed after childbirth, before housewarming and other auspicious ceremonies, and when beginning new undertakings.',
   60, 1500, 24,
   $j${
     "te": {
       "name": "పుణ్యాహవచనం",
       "deity": "వరుణ దేవుడు మరియు శ్రీ గణపతి",
       "short_description": "శుభకార్యాలకు ముందు మరియు అశౌచం తర్వాత వ్యక్తులను, ప్రదేశాలను పవిత్రం చేసే వైదిక శుద్ధి కర్మ.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు జలంతో కలశాన్ని స్థాపించి, అందులో వరుణ దేవుని మరియు పుణ్య నదులను ఆవాహన చేస్తారు. ఆ రోజుకు, ఆ ప్రదేశానికి శుభం, క్షేమం మరియు సమృద్ధి కలగాలని పుణ్యాహవచన మంత్రాలు పఠిస్తారు. అనంతరం ఆ పవిత్ర జలాన్ని కుటుంబ సభ్యులపై మరియు ఇల్లంతా ప్రోక్షణ చేసి, హారతితో కర్మ ముగిస్తారు.",
       "significance": "పుణ్యాహవచనం ఇంటిని, కుటుంబాన్ని పవిత్రం చేస్తుంది; పురుడు తర్వాత, గృహప్రవేశం వంటి శుభకార్యాలకు ముందు మరియు కొత్త పనులు ప్రారంభించేటప్పుడు సంప్రదాయంగా చేస్తారు.",
       "occasions": ["పురుడు తర్వాత", "శుభకార్యాలకు ముందు", "గృహ శుద్ధి", "కొత్త వాహనం"]
     },
     "hi": {
       "name": "पुण्याहवाचन",
       "deity": "वरुण देव और भगवान गणपति",
       "short_description": "शुभ कार्यों से पहले और अशौच के बाद व्यक्तियों और स्थानों को पवित्र करने वाला वैदिक शुद्धि कर्म।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी जल से भरा कलश स्थापित करके उसमें वरुण देव और पवित्र नदियों का आवाहन करते हैं। उस दिन और स्थान के लिए मंगल, कल्याण और समृद्धि की कामना से पुण्याहवाचन मंत्रों का पाठ होता है। फिर उस पवित्र जल का परिवार पर और पूरे घर में प्रोक्षण किया जाता है और आरती के साथ कर्म संपन्न होता है।",
       "significance": "पुण्याहवाचन घर और परिवार को पवित्र करता है; यह परंपरागत रूप से शिशु जन्म के बाद, गृहप्रवेश जैसे शुभ कार्यों से पहले और नए कार्यों के आरंभ पर किया जाता है।",
       "occasions": ["शिशु जन्म के बाद", "शुभ कार्यों से पहले", "गृह शुद्धि", "नया वाहन"]
     }
   }$j$),

  ('abhishekam', 'Abhishekam (General)', 'अभिषेकः', 'ceremonies',
   'Deity of Your Choice',
   array['Birthdays', 'Festivals', 'Mondays', 'Special Sankalpam'],
   'Sacred bathing of the deity of your choice with panchamrutham and holy waters, to the chanting of Vedic hymns.',
   'After Ganapathi pooja and Sankalpam, the Pandit performs abhishekam to the chosen deity — idol, Shivalingam or saligramam — with water, panchamrutham (milk, curd, ghee, honey and sugar), tender coconut water and other sacred dravyas, while chanting the appropriate Vedic hymns such as the Purusha Suktam or Sri Rudram. The deity is then dressed and decorated (alankaram), followed by ashtottara archana, naivedyam and mangala harathi.',
   'Abhishekam is a loving act of bathing the Lord; it is offered with devotion for inner purity and the blessings of the deity.',
   90, 2100, 25,
   $j${
     "te": {
       "name": "అభిషేకం",
       "deity": "మీ ఇష్టదైవం",
       "short_description": "మీ ఇష్టదైవానికి పంచామృతాలు, పవిత్ర జలాలతో వేద మంత్రాల నడుమ చేసే అభిషేకం.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు ఎంచుకున్న దేవతా విగ్రహం, శివలింగం లేదా సాలగ్రామానికి జలం, పంచామృతం (పాలు, పెరుగు, నెయ్యి, తేనె, పంచదార), కొబ్బరి నీళ్ళు మొదలైన పవిత్ర ద్రవ్యాలతో, పురుష సూక్తం లేదా శ్రీ రుద్రం వంటి వేద మంత్రాలు పఠిస్తూ అభిషేకం చేస్తారు. అనంతరం వస్త్రాలు, పుష్పాలతో అలంకారం చేసి, అష్టోత్తర శతనామార్చన, నైవేద్యం మరియు మంగళ హారతి సమర్పిస్తారు.",
       "significance": "అభిషేకం భగవంతుని ప్రేమతో స్నానం చేయించే సేవ; అంతఃశుద్ధి కోసం, దైవానుగ్రహం కోసం భక్తితో సమర్పిస్తారు.",
       "occasions": ["పుట్టినరోజులు", "పండుగలు", "సోమవారం", "ప్రత్యేక సంకల్పం"]
     },
     "hi": {
       "name": "अभिषेक (सामान्य)",
       "deity": "आपके इष्टदेव",
       "short_description": "आपके इष्टदेव का पंचामृत और पवित्र जल से वैदिक मंत्रों के साथ अभिषेक।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी चुने हुए देवता की प्रतिमा, शिवलिंग या शालिग्राम का जल, पंचामृत (दूध, दही, घी, शहद और शक्कर), नारियल पानी और अन्य पवित्र द्रव्यों से, पुरुष सूक्त या श्री रुद्रम जैसे वैदिक मंत्रों के साथ अभिषेक करते हैं। इसके बाद वस्त्र और पुष्पों से श्रृंगार करके अष्टोत्तर शतनामार्चन, नैवेद्य और मंगल आरती की जाती है।",
       "significance": "अभिषेक भगवान को प्रेमपूर्वक स्नान कराने की सेवा है; इसे अंतःशुद्धि और देवता की कृपा के लिए भक्ति से अर्पित किया जाता है।",
       "occasions": ["जन्मदिन", "पर्व-त्योहार", "सोमवार", "विशेष संकल्प"]
     }
   }$j$),

  -- ===================================================================================
  -- Homams & Special Poojas
  -- ===================================================================================
  ('rudra-homam', 'Rudra Homam', 'रुद्र होमः', 'homams-special',
   'Lord Shiva (Rudra)',
   array['Maha Shivaratri', 'Karthika Masam', 'Mondays', 'Health & Peace'],
   'A Vedic fire ritual to Lord Rudra with the chanting of Sri Rudram (Namakam) and Chamakam.',
   'After Ganapathi pooja, Punyahavachanam and Kalasha sthapana, the Pandit invokes Lord Rudra into the kalasham and the sacred fire. Sri Rudram (Namakam) is chanted with ahutis of ghee, samidhas and homa dravyas, and with the Chamakam a continuous stream of ghee (Vasordhara) is offered. The homam concludes with Purnahuti, prokshana of the kalasha water and mangala harathi.',
   'Rudra Homam worships Lord Shiva through Sri Rudram, the most revered hymn of the Krishna Yajurveda, and is performed seeking health, peace and relief from difficulties.',
   240, 7100, 26,
   $j${
     "te": {
       "name": "రుద్ర హోమం",
       "deity": "శ్రీ రుద్రుడు (పరమేశ్వరుడు)",
       "short_description": "శ్రీ రుద్రం (నమకం), చమకం పఠనంతో పరమేశ్వరునికి చేసే వైదిక హోమం.",
       "description": "గణపతి పూజ, పుణ్యాహవచనం మరియు కలశ స్థాపన తర్వాత పురోహితులు కలశంలో మరియు హోమాగ్నిలో శ్రీ రుద్రుని ఆవాహన చేస్తారు. శ్రీ రుద్రం (నమకం) పఠిస్తూ నెయ్యి, సమిధలు మరియు హోమ ద్రవ్యాలను ఆహుతులుగా సమర్పిస్తారు; చమకంతో పాటు నిరంతర నేతి ధారగా వసోర్ధార సమర్పిస్తారు. పూర్ణాహుతి, కలశ జల ప్రోక్షణ మరియు మంగళ హారతితో హోమం సంపూర్ణమవుతుంది.",
       "significance": "కృష్ణ యజుర్వేదంలోని అత్యంత పవిత్రమైన శ్రీ రుద్రంతో పరమేశ్వరుని ఆరాధించే ఈ హోమాన్ని ఆరోగ్యం, శాంతి మరియు కష్ట నివారణ కోసం చేస్తారు.",
       "occasions": ["మహా శివరాత్రి", "కార్తీక మాసం", "సోమవారం", "ఆరోగ్యం మరియు శాంతి"]
     },
     "hi": {
       "name": "रुद्र होम",
       "deity": "भगवान शिव (रुद्र)",
       "short_description": "श्री रुद्रम (नमकम) और चमकम के पाठ के साथ भगवान रुद्र का वैदिक हवन।",
       "description": "गणपति पूजा, पुण्याहवाचन और कलश स्थापना के बाद पंडित जी कलश और यज्ञाग्नि में भगवान रुद्र का आवाहन करते हैं। श्री रुद्रम (नमकम) के पाठ के साथ घी, समिधा और हवन सामग्री की आहुतियाँ दी जाती हैं, और चमकम के साथ घी की अखंड धारा (वसोर्धारा) अर्पित की जाती है। पूर्णाहुति, कलश जल प्रोक्षण और मंगल आरती के साथ होम संपन्न होता है।",
       "significance": "रुद्र होम कृष्ण यजुर्वेद के सबसे पूजनीय सूक्त श्री रुद्रम से भगवान शिव की उपासना है, और यह स्वास्थ्य, शांति तथा कष्टों से मुक्ति की कामना से किया जाता है।",
       "occasions": ["महाशिवरात्रि", "कार्तिक मास", "सोमवार", "स्वास्थ्य और शांति"]
     }
   }$j$),

  -- existing slug (from seed.sql): English text kept, category updated
  ('rudrabhishekam', 'Rudrabhishekam', 'रुद्राभिषेकः', 'homams-special',
   'Lord Shiva',
   array['Somavara (Monday)', 'Shravan Maas', 'Maha Shivaratri', 'Pradosh', 'Health & Peace'],
   'Abhishekam of the Shivling with Panchamrit to the chanting of Sri Rudram and Chamakam.',
   'The Shivling is bathed in a continuous stream of milk, curd, ghee, honey, sugarcane juice, tender coconut water and Gangajal while the Pandit chants the Sri Rudram (Namakam) and Chamakam from the Krishna Yajurveda. 108 Bilva patras are offered, followed by alankara with vibhuti and chandan, naivedya and aarti.',
   'Rudrabhishekam propitiates the fierce aspect of Shiva; devotees perform it praying for health, peace and spiritual progress.',
   150, 5100, 27,
   $j${
     "te": {
       "name": "రుద్రాభిషేకం",
       "deity": "పరమేశ్వరుడు (శ్రీ శివుడు)",
       "short_description": "శ్రీ రుద్రం, చమకం పఠనంతో శివలింగానికి పంచామృతాలతో చేసే అభిషేకం.",
       "description": "కృష్ణ యజుర్వేదంలోని శ్రీ రుద్రం (నమకం) మరియు చమకం పురోహితులు పఠిస్తుండగా, పాలు, పెరుగు, నెయ్యి, తేనె, చెరకు రసం, కొబ్బరి నీళ్ళు మరియు గంగాజలం నిరంతర ధారగా శివలింగానికి అభిషేకం చేస్తారు. 108 బిల్వ పత్రాలు సమర్పించి, విభూతి, చందనంతో అలంకారం చేసి, నైవేద్యం మరియు హారతి ఇస్తారు.",
       "significance": "రుద్రాభిషేకం పరమేశ్వరుని ఉగ్ర రూపాన్ని శాంతింపజేసి, ప్రతికూల కర్మలను తొలగించి, ఆరోగ్యం, శాంతి మరియు ఆధ్యాత్మిక పురోగతిని ప్రసాదిస్తుందని విశ్వాసం.",
       "occasions": ["సోమవారం", "శ్రావణ మాసం", "మహా శివరాత్రి", "ప్రదోషం", "ఆరోగ్యం మరియు శాంతి"]
     },
     "hi": {
       "name": "रुद्राभिषेक",
       "deity": "भगवान शिव",
       "short_description": "श्री रुद्रम और चमकम के पाठ के साथ शिवलिंग का पंचामृत अभिषेक।",
       "description": "पंडित जी कृष्ण यजुर्वेद के श्री रुद्रम (नमकम) और चमकम का पाठ करते हैं और शिवलिंग पर दूध, दही, घी, शहद, गन्ने का रस, नारियल पानी और गंगाजल की अखंड धारा से अभिषेक होता है। 108 बिल्वपत्र अर्पित किए जाते हैं, फिर भस्म और चंदन से श्रृंगार, नैवेद्य और आरती होती है।",
       "significance": "मान्यता है कि रुद्राभिषेक शिव के उग्र रूप को शांत करता है, नकारात्मक कर्मों का क्षय करता है और स्वास्थ्य, शांति व आध्यात्मिक उन्नति प्रदान करता है।",
       "occasions": ["सोमवार", "श्रावण मास", "महाशिवरात्रि", "प्रदोष", "स्वास्थ्य और शांति"]
     }
   }$j$),

  ('maha-nyasa-rudrabhishekam', 'Maha Nyasa Poorvaka Rudrabhishekam', 'महान्यासपूर्वक रुद्राभिषेकः', 'homams-special',
   'Lord Shiva (Rudra)',
   array['Maha Shivaratri', 'Karthika Somavaram', 'Shravana Masam', 'Special Sankalpam'],
   'The most elaborate form of Rudrabhishekam, preceded by the Vedic Mahanyasam.',
   'After Ganapathi pooja, Sankalpam and Kalasha pooja, the Pandit recites the Mahanyasam — the elaborate Vedic sequence of nyasas and invocations through which the worshipper prepares himself to worship Rudra. The Shivalingam is then bathed with milk, panchamrutham, sacred waters and other dravyas while Sri Rudram is chanted, in multiple recitations as per the sankalpam, followed by the Chamakam. The abhishekam concludes with bilva archana, alankaram, naivedyam and mangala harathi.',
   'Maha Nyasa Poorvaka Rudrabhishekam is the most elaborate and revered form of Rudra worship, offered to Lord Shiva with deep devotion for peace, health and spiritual upliftment.',
   240, 11000, 28,
   $j${
     "te": {
       "name": "మహాన్యాస పూర్వక రుద్రాభిషేకం",
       "deity": "శ్రీ రుద్రుడు (పరమేశ్వరుడు)",
       "short_description": "వైదిక మహాన్యాస పఠనంతో ప్రారంభమయ్యే, అత్యంత విశేషమైన రుద్రాభిషేకం.",
       "description": "గణపతి పూజ, సంకల్పం మరియు కలశ పూజ తర్వాత పురోహితులు మహాన్యాసం పఠిస్తారు — రుద్రారాధనకు ముందు ఉపాసకుడు తనను తాను సిద్ధం చేసుకునే న్యాసాలు, ఆవాహనలతో కూడిన విస్తృత వైదిక క్రమం ఇది. అనంతరం సంకల్పం ప్రకారం శ్రీ రుద్రాన్ని పలుమార్లు ఆవృత్తి చేస్తూ, తర్వాత చమకం పఠిస్తూ, పాలు, పంచామృతం, పవిత్ర జలాలు మొదలైన ద్రవ్యాలతో శివలింగానికి అభిషేకం చేస్తారు. బిల్వార్చన, అలంకారం, నైవేద్యం మరియు మంగళ హారతితో అభిషేకం సంపూర్ణమవుతుంది.",
       "significance": "మహాన్యాస పూర్వక రుద్రాభిషేకం రుద్రారాధనలలో అత్యంత విస్తృతమైనది, విశిష్టమైనది; శాంతి, ఆరోగ్యం మరియు ఆధ్యాత్మిక ఉన్నతి కోసం పరమేశ్వరునికి ప్రగాఢ భక్తితో సమర్పిస్తారు.",
       "occasions": ["మహా శివరాత్రి", "కార్తీక సోమవారం", "శ్రావణ మాసం", "ప్రత్యేక సంకల్పం"]
     },
     "hi": {
       "name": "महान्यास पूर्वक रुद्राभिषेक",
       "deity": "भगवान शिव (रुद्र)",
       "short_description": "वैदिक महान्यास से आरंभ होने वाला रुद्राभिषेक का सबसे विस्तृत स्वरूप।",
       "description": "गणपति पूजा, संकल्प और कलश पूजा के बाद पंडित जी महान्यास का पाठ करते हैं — न्यासों और आवाहनों का वह विस्तृत वैदिक क्रम जिससे उपासक रुद्र की आराधना के लिए स्वयं को तैयार करता है। इसके बाद संकल्प के अनुसार श्री रुद्रम की अनेक आवृत्तियों और फिर चमकम के पाठ के साथ दूध, पंचामृत, पवित्र जल और अन्य द्रव्यों से शिवलिंग का अभिषेक किया जाता है। बिल्वार्चन, श्रृंगार, नैवेद्य और मंगल आरती के साथ अभिषेक संपन्न होता है।",
       "significance": "महान्यास पूर्वक रुद्राभिषेक रुद्र उपासना का सबसे विस्तृत और प्रतिष्ठित रूप है, जिसे शांति, स्वास्थ्य और आध्यात्मिक उन्नति के लिए गहरी भक्ति से भगवान शिव को अर्पित किया जाता है।",
       "occasions": ["महाशिवरात्रि", "कार्तिक सोमवार", "श्रावण मास", "विशेष संकल्प"]
     }
   }$j$),

  ('business-inauguration-pooja', 'Business Inauguration Pooja', 'व्यापार प्रारम्भ पूजा', 'homams-special',
   'Lord Ganapathi, Sri Mahalakshmi & Lord Kubera',
   array['Shop Opening', 'Office Inauguration', 'New Factory or Unit', 'Business Anniversary'],
   'Begin your shop, office or business with prayers to Ganapathi and Mahalakshmi for an auspicious start.',
   'The Pandit begins with Ganapathi pooja, a Sankalpam in the name of the business and Punyahavachanam, sprinkling the sanctified water across the premises. Sri Mahalakshmi and Lord Kubera are then worshipped, and pooja is offered to the cash box, account books and the tools or equipment of the trade. The ceremony concludes with harathi shown throughout the premises and the distribution of prasadam.',
   'Starting a venture with prayers to Ganapathi and Mahalakshmi seeks the removal of obstacles and blessings for honest, steady and prosperous growth.',
   90, 3100, 29,
   $j${
     "te": {
       "name": "వ్యాపార ప్రారంభ పూజ",
       "deity": "శ్రీ గణపతి, శ్రీ మహాలక్ష్మి మరియు కుబేరుడు",
       "short_description": "మీ దుకాణం, కార్యాలయం లేదా వ్యాపారాన్ని గణపతి, మహాలక్ష్మి ఆశీస్సులతో శుభారంభం చేసే పూజ.",
       "description": "పురోహితులు గణపతి పూజ, వ్యాపార సంస్థ పేరుతో సంకల్పం మరియు పుణ్యాహవచనంతో ప్రారంభించి, ఆ పవిత్ర జలాన్ని ప్రాంగణమంతా ప్రోక్షణ చేస్తారు. అనంతరం శ్రీ మహాలక్ష్మిని, కుబేరుని పూజించి, గల్లా పెట్టె, లెక్కల పుస్తకాలు మరియు వ్యాపార పరికరాలకు పూజ చేస్తారు. ప్రాంగణమంతా హారతి చూపించి, ప్రసాద వితరణతో పూజ ముగుస్తుంది.",
       "significance": "గణపతి, మహాలక్ష్మి ప్రార్థనలతో వ్యాపారాన్ని ప్రారంభించి, విఘ్నాలు తొలగి నిజాయితీతో కూడిన స్థిరమైన అభివృద్ధి కలగాలని ఆశీస్సులు కోరుకుంటారు.",
       "occasions": ["దుకాణం ప్రారంభం", "కార్యాలయ ప్రారంభోత్సవం", "కొత్త పరిశ్రమ / యూనిట్", "వ్యాపార వార్షికోత్సవం"]
     },
     "hi": {
       "name": "व्यापार प्रारंभ पूजा",
       "deity": "भगवान गणपति, माता श्री महालक्ष्मी और कुबेर देव",
       "short_description": "अपनी दुकान, कार्यालय या व्यवसाय का शुभारंभ गणपति और महालक्ष्मी की प्रार्थना के साथ करें।",
       "description": "पंडित जी गणपति पूजा, व्यवसाय के नाम से संकल्प और पुण्याहवाचन से आरंभ करके पवित्र जल का पूरे परिसर में प्रोक्षण करते हैं। फिर श्री महालक्ष्मी और कुबेर देव की पूजा होती है, तथा गल्ला, बही-खाते और व्यापार के उपकरणों का पूजन किया जाता है। पूरे परिसर में आरती और प्रसाद वितरण के साथ पूजा संपन्न होती है।",
       "significance": "गणपति और महालक्ष्मी की प्रार्थना से व्यवसाय आरंभ करके विघ्नों के निवारण और ईमानदार, स्थिर व समृद्ध प्रगति का आशीर्वाद माँगा जाता है।",
       "occasions": ["दुकान का उद्घाटन", "कार्यालय उद्घाटन", "नई फैक्ट्री या इकाई", "व्यवसाय की वर्षगाँठ"]
     }
   }$j$),

  ('shankusthapana', 'Shankusthapana (Bhoomi Pooja)', 'शङ्कुस्थापनम् (भूमि पूजा)', 'homams-special',
   'Bhudevi, Vastu Purusha & Lord Ganapathi',
   array['Foundation Stone Laying', 'New House Construction', 'Commercial Building', 'Bhoomi Pooja'],
   'The foundation-stone ceremony that seeks Mother Earth''s blessings before construction begins.',
   'The Pandit begins with Ganapathi pooja, Sankalpam and Punyahavachanam at the site, then worships Bhudevi, Vastu Purusha and the guardian deities of the directions. Pooja is offered to the foundation stone (shanku) and the pit, usually in the north-east (Eshanya) corner, into which navadhanya, pancharatna and other sacred items are placed. At the muhurtham the owners lay the first stone, a coconut is broken, and the ceremony concludes with harathi and prasadam.',
   'Shankusthapana seeks the permission and blessings of Mother Earth before building, praying for the safe completion of the construction and the well-being of all who will live or work there.',
   120, 5100, 30,
   $j${
     "te": {
       "name": "శంకుస్థాపన (భూమి పూజ)",
       "deity": "భూదేవి, వాస్తు పురుషుడు మరియు శ్రీ గణపతి",
       "short_description": "నిర్మాణం ప్రారంభించే ముందు భూమాత ఆశీస్సులు కోరుతూ చేసే శంకుస్థాపన కార్యక్రమం.",
       "description": "పురోహితులు స్థలంలో గణపతి పూజ, సంకల్పం మరియు పుణ్యాహవచనంతో ప్రారంభించి, భూదేవిని, వాస్తు పురుషుని మరియు దిక్పాలకులను పూజిస్తారు. సాధారణంగా ఈశాన్య మూలలో తవ్విన గుంతకు మరియు శంకుస్థాపన రాయికి పూజ చేసి, అందులో నవధాన్యాలు, పంచరత్నాలు మరియు ఇతర పవిత్ర ద్రవ్యాలు ఉంచుతారు. శుభ ముహూర్తంలో యజమానులు మొదటి రాయిని ఉంచి, కొబ్బరికాయ కొట్టగా, హారతి మరియు ప్రసాదంతో కార్యక్రమం ముగుస్తుంది.",
       "significance": "నిర్మాణానికి ముందు భూమాత అనుమతిని, ఆశీస్సులను కోరుతూ, నిర్మాణం సురక్షితంగా పూర్తి కావాలని, అందులో నివసించే మరియు పనిచేసే వారందరి క్షేమం కోసం శంకుస్థాపన చేస్తారు.",
       "occasions": ["శంకుస్థాపన", "నూతన గృహ నిర్మాణం", "వాణిజ్య భవనం", "భూమి పూజ"]
     },
     "hi": {
       "name": "शंकुस्थापना (भूमि पूजन)",
       "deity": "भूदेवी, वास्तु पुरुष और भगवान गणपति",
       "short_description": "निर्माण शुरू करने से पहले धरती माता का आशीर्वाद माँगने वाला शिलान्यास (भूमि पूजन) समारोह।",
       "description": "पंडित जी स्थल पर गणपति पूजा, संकल्प और पुण्याहवाचन से आरंभ करके भूदेवी, वास्तु पुरुष और दिक्पालों की पूजा करते हैं। आमतौर पर ईशान (उत्तर-पूर्व) कोने में खोदे गए गड्ढे और नींव के पत्थर (शंकु) की पूजा करके उसमें नवधान्य, पंचरत्न और अन्य पवित्र वस्तुएँ रखी जाती हैं। शुभ मुहूर्त पर स्वामी पहला पत्थर रखते हैं, नारियल फोड़ा जाता है और आरती व प्रसाद के साथ समारोह संपन्न होता है।",
       "significance": "शंकुस्थापना निर्माण से पहले धरती माता की अनुमति और आशीर्वाद माँगती है, ताकि निर्माण सुरक्षित रूप से पूरा हो और वहाँ रहने या काम करने वाले सभी का कल्याण हो।",
       "occasions": ["शिलान्यास", "नए घर का निर्माण", "व्यावसायिक भवन", "भूमि पूजन"]
     }
   }$j$),

  -- existing slug (from seed.sql): English text kept, name/category updated
  ('ganapati-homam', 'Ganapathi Homam', 'महागणपति होमः', 'homams-special',
   'Lord Ganesha',
   array['New Beginnings', 'Business Opening', 'Vehicle Purchase', 'Chaturthi'],
   'A fire ritual to Mahaganapati with Ashta Dravya to remove obstacles before any new beginning.',
   'Following Sankalpa and Kalash puja, the Pandit invokes Mahaganapati into the sacred fire and offers ahutis of the Ashta Dravya — modak, beaten rice, puffed rice, sugarcane, coconut, sesame, banana and ghee — while chanting the Ganapati Moola Mantra and Ganapati Atharvashirsha. The homam culminates with Purnahuti, aarti and prasad.',
   'Lord Ganesha is Vighnaharta, the remover of obstacles. This homam is performed first before any auspicious undertaking for success and clarity.',
   120, 4100, 31,
   $j${
     "te": {
       "name": "గణపతి హోమం",
       "deity": "శ్రీ గణపతి (విఘ్నేశ్వరుడు)",
       "short_description": "ఏ నూతన కార్యానికైనా ముందు విఘ్నాలు తొలగాలని అష్టద్రవ్యాలతో మహాగణపతికి చేసే హోమం.",
       "description": "సంకల్పం మరియు కలశ పూజ తర్వాత పురోహితులు హోమాగ్నిలో మహాగణపతిని ఆవాహన చేసి, గణపతి మూల మంత్రం మరియు గణపతి అథర్వశీర్షం పఠిస్తూ అష్టద్రవ్యాలను — మోదకాలు, అటుకులు, పేలాలు, చెరకు, కొబ్బరి, నువ్వులు, అరటిపండు మరియు నెయ్యి — ఆహుతులుగా సమర్పిస్తారు. పూర్ణాహుతి, హారతి మరియు ప్రసాదంతో హోమం సంపూర్ణమవుతుంది.",
       "significance": "విఘ్నహర్త అయిన శ్రీ గణపతికి ఏ శుభకార్యానికైనా ముందుగా ఈ హోమం చేసి, కార్యసిద్ధి మరియు స్పష్టత కోసం ఆశీస్సులు కోరుకుంటారు.",
       "occasions": ["నూతన ప్రారంభాలు", "వ్యాపార ప్రారంభం", "కొత్త వాహనం", "చతుర్థి"]
     },
     "hi": {
       "name": "गणपति होम",
       "deity": "भगवान गणेश",
       "short_description": "किसी भी नए आरंभ से पहले विघ्नों को दूर करने के लिए अष्ट द्रव्य से महागणपति का हवन।",
       "description": "संकल्प और कलश पूजा के बाद पंडित जी यज्ञाग्नि में महागणपति का आवाहन करते हैं और गणपति मूल मंत्र तथा गणपति अथर्वशीर्ष का पाठ करते हुए अष्ट द्रव्य — मोदक, पोहा, लाजा (मुरमुरे), गन्ना, नारियल, तिल, केला और घी — की आहुतियाँ देते हैं। पूर्णाहुति, आरती और प्रसाद के साथ होम संपन्न होता है।",
       "significance": "भगवान गणेश विघ्नहर्ता हैं; किसी भी शुभ कार्य से पहले सफलता और स्पष्टता के लिए यह होम सबसे पहले किया जाता है।",
       "occasions": ["नए कार्य का आरंभ", "व्यवसाय का उद्घाटन", "नया वाहन", "चतुर्थी"]
     }
   }$j$),

  ('sudarshana-homam', 'Sudarshana Homam', 'सुदर्शन होमः', 'homams-special',
   'Lord Sudarshana (the divine discus of Sri Maha Vishnu)',
   array['Protection & Peace', 'Housewarming', 'New Ventures', 'Health Concerns'],
   'A protective homam to Lord Sudarshana, the divine discus of Lord Vishnu.',
   'After Vishwaksena aradhana or Ganapathi pooja, Punyahavachanam and Kalasha sthapana, the Pandit invokes Lord Sudarshana into the kalasham and the sacred fire. Ahutis of ghee, samidhas and homa dravyas are offered with the Sudarshana mantras, along with the recitation of the Sudarshana Ashtakam. The homam concludes with Purnahuti, prokshana of the kalasha water, mangala harathi and prasadam.',
   'Lord Sudarshana is the protective power of Lord Vishnu; this homam is performed seeking protection from negative influences, the removal of obstacles and peace of mind.',
   240, 7100, 32,
   $j${
     "te": {
       "name": "సుదర్శన హోమం",
       "deity": "శ్రీ సుదర్శన భగవానుడు (శ్రీ మహావిష్ణువు చక్రాయుధం)",
       "short_description": "శ్రీ మహావిష్ణువు దివ్య చక్రాయుధమైన శ్రీ సుదర్శన భగవానునికి రక్షణ కోసం చేసే హోమం.",
       "description": "విష్వక్సేన ఆరాధన లేదా గణపతి పూజ, పుణ్యాహవచనం మరియు కలశ స్థాపన తర్వాత పురోహితులు కలశంలో మరియు హోమాగ్నిలో శ్రీ సుదర్శన భగవానుని ఆవాహన చేస్తారు. సుదర్శన మంత్రాలతో నెయ్యి, సమిధలు మరియు హోమ ద్రవ్యాలను ఆహుతులుగా సమర్పిస్తూ, సుదర్శన అష్టకం పఠిస్తారు. పూర్ణాహుతి, కలశ జల ప్రోక్షణ, మంగళ హారతి మరియు ప్రసాదంతో హోమం సంపూర్ణమవుతుంది.",
       "significance": "శ్రీ సుదర్శనుడు శ్రీ మహావిష్ణువు యొక్క రక్షా శక్తి; ప్రతికూల ప్రభావాల నుండి రక్షణ, విఘ్న నివారణ మరియు మనశ్శాంతి కోసం ఈ హోమం చేస్తారు.",
       "occasions": ["రక్షణ మరియు శాంతి", "గృహప్రవేశం", "నూతన కార్యాలు", "ఆరోగ్య సమస్యలు"]
     },
     "hi": {
       "name": "सुदर्शन होम",
       "deity": "भगवान सुदर्शन (श्री महाविष्णु का दिव्य चक्र)",
       "short_description": "भगवान विष्णु के दिव्य चक्र, भगवान सुदर्शन का रक्षा हेतु हवन।",
       "description": "विष्वक्सेन आराधना या गणपति पूजा, पुण्याहवाचन और कलश स्थापना के बाद पंडित जी कलश और यज्ञाग्नि में भगवान सुदर्शन का आवाहन करते हैं। सुदर्शन मंत्रों के साथ घी, समिधा और हवन सामग्री की आहुतियाँ दी जाती हैं और सुदर्शन अष्टकम का पाठ होता है। पूर्णाहुति, कलश जल प्रोक्षण, मंगल आरती और प्रसाद के साथ होम संपन्न होता है।",
       "significance": "भगवान सुदर्शन श्री विष्णु की रक्षक शक्ति हैं; यह होम नकारात्मक प्रभावों से रक्षा, विघ्नों के निवारण और मन की शांति की कामना से किया जाता है।",
       "occasions": ["रक्षा और शांति", "गृहप्रवेश", "नए कार्य", "स्वास्थ्य संबंधी चिंताएँ"]
     }
   }$j$),

  ('durga-navaratri', 'Durga Navaratri (Sharannavaratri) Poojas', 'शरन्नवरात्रि पूजा', 'homams-special',
   'Goddess Durga (the Divine Mother)',
   array['Sharannavaratri (Dasara)', 'Durgashtami', 'Mahanavami', 'Ashwayuja Masam'],
   'Daily Devi pooja at your home on all nine days of Sharannavaratri; the duration shown is for each day''s pooja.',
   'This booking covers the Pandit''s daily Navaratri pooja on all nine days, beginning with Kalasha sthapana on Ashwayuja Shukla Pratipada; the duration shown is for each day. Each day Goddess Durga is worshipped with Shodashopachara pooja, kumkuma archana and parayanam of the Lalitha Sahasranamam or Devi stotras, with naivedyam and the day''s alankaram as per family tradition. Special poojas are offered on Durgashtami and Mahanavami, and the observance concludes with harathi and the Kalasha udvasana.',
   'Sharannavaratri celebrates the victory of the Divine Mother over evil; worshipping her through the nine days is an offering of devotion for strength, wisdom and the family''s welfare.',
   180, 21000, 33,
   $j${
     "te": {
       "name": "దుర్గా నవరాత్రులు (శరన్నవరాత్రులు)",
       "deity": "శ్రీ దుర్గా దేవి (జగన్మాత)",
       "short_description": "శరన్నవరాత్రుల తొమ్మిది రోజులూ మీ ఇంట్లో ప్రతిరోజూ జరిగే దేవీ పూజ; చూపిన సమయం ఒక్కో రోజు పూజకు సంబంధించినది.",
       "description": "ఈ బుకింగ్ ద్వారా ఆశ్వయుజ శుద్ధ పాడ్యమి నాడు కలశ స్థాపనతో ప్రారంభించి, నవరాత్రుల తొమ్మిది రోజులూ పురోహితులు నిత్య పూజ చేస్తారు; చూపిన సమయం ఒక్కో రోజుకు సంబంధించినది. ప్రతిరోజూ శ్రీ దుర్గా దేవికి షోడశోపచార పూజ, కుంకుమార్చన, లలితా సహస్రనామ లేదా దేవీ స్తోత్ర పారాయణం, కుటుంబ సంప్రదాయం ప్రకారం ఆనాటి అలంకారం మరియు నైవేద్యం జరుగుతాయి. దుర్గాష్టమి, మహర్నవమి రోజులలో ప్రత్యేక పూజలు చేసి, హారతి మరియు కలశ ఉద్వాసనతో నవరాత్రి పూజలు సంపూర్ణమవుతాయి.",
       "significance": "దుష్టశక్తులపై జగన్మాత విజయాన్ని స్మరించే శరన్నవరాత్రులలో తొమ్మిది రోజులూ అమ్మవారిని ఆరాధించడం, బలం, జ్ఞానం మరియు కుటుంబ క్షేమం కోసం సమర్పించే భక్తి నివేదన.",
       "occasions": ["శరన్నవరాత్రులు (దసరా)", "దుర్గాష్టమి", "మహర్నవమి", "ఆశ్వయుజ మాసం"]
     },
     "hi": {
       "name": "दुर्गा नवरात्रि (शारदीय नवरात्रि) पूजा",
       "deity": "माँ दुर्गा (जगन्माता)",
       "short_description": "शारदीय नवरात्रि के सभी नौ दिनों में आपके घर पर दैनिक देवी पूजा; दिखाई गई अवधि प्रतिदिन की पूजा की है।",
       "description": "इस बुकिंग में आश्विन शुक्ल प्रतिपदा पर कलश स्थापना से आरंभ करके नवरात्रि के सभी नौ दिनों तक पंडित जी द्वारा दैनिक पूजा शामिल है; दिखाई गई अवधि प्रतिदिन की है। प्रतिदिन माँ दुर्गा की षोडशोपचार पूजा, कुमकुमार्चन, ललिता सहस्रनाम या देवी स्तोत्रों का पाठ, तथा परिवार की परंपरा के अनुसार उस दिन का श्रृंगार और नैवेद्य होता है। दुर्गाष्टमी और महानवमी पर विशेष पूजा होती है, और आरती व कलश उद्वासन के साथ नवरात्रि अनुष्ठान संपन्न होता है।",
       "significance": "शारदीय नवरात्रि बुराई पर जगन्माता की विजय का उत्सव है; नौ दिनों तक माँ की आराधना बल, ज्ञान और परिवार के कल्याण के लिए भक्ति का अर्पण है।",
       "occasions": ["शारदीय नवरात्रि (दशहरा)", "दुर्गाष्टमी", "महानवमी", "आश्विन मास"]
     }
   }$j$),

  -- ===================================================================================
  -- Traditional Rituals
  -- ===================================================================================
  ('swayampakam', 'Swayampakam', 'स्वयंपाक दानम्', 'traditional-rituals',
   'Sri Maha Vishnu & Pitru Devatas',
   array['Amavasya', 'Mahalaya Paksham', 'Masikam', 'Vratham Completion'],
   'The traditional dana of uncooked food provisions to a Brahmana, offered with sankalpam on sacred days and in memory of ancestors.',
   'The Pandit guides the family through Achamanam and a Sankalpam stating the occasion and purpose of the dana. The swayampakam — rice, dal, vegetables, ghee, fruits and other uncooked provisions — is arranged with tamboolam and dakshina, and is offered with the prescribed mantras. The rite concludes with the recipient''s blessings for the family.',
   'Giving food in any form is regarded as a great act of merit; Swayampakam is offered on sacred days such as Amavasya and Mahalaya Paksham, and often in remembrance of departed ancestors.',
   60, 1100, 34,
   $j${
     "te": {
       "name": "స్వయంపాకం",
       "deity": "శ్రీ మహావిష్ణువు మరియు పితృదేవతలు",
       "short_description": "పవిత్ర దినాలలో మరియు పితృదేవతల స్మరణలో సంకల్పపూర్వకంగా బ్రాహ్మణునికి వండని ఆహార పదార్థాలను దానం చేసే సంప్రదాయ కర్మ.",
       "description": "పురోహితులు కుటుంబ సభ్యులతో ఆచమనం చేయించి, సందర్భాన్ని మరియు దాన ఉద్దేశాన్ని తెలిపే సంకల్పం చెప్పిస్తారు. బియ్యం, పప్పు, కూరగాయలు, నెయ్యి, పండ్లు మొదలైన వండని పదార్థాలతో కూడిన స్వయంపాకాన్ని తాంబూలం, దక్షిణతో సిద్ధం చేసి, నిర్దేశిత మంత్రాలతో దానం చేస్తారు. దానం స్వీకరించినవారి ఆశీర్వచనంతో కర్మ ముగుస్తుంది.",
       "significance": "ఏ రూపంలోనైనా అన్నదానం మహా పుణ్యకార్యంగా భావిస్తారు; అమావాస్య, మహాలయ పక్షం వంటి పవిత్ర దినాలలో, తరచుగా దివంగత పితృదేవతల స్మరణలో స్వయంపాకం సమర్పిస్తారు.",
       "occasions": ["అమావాస్య", "మహాలయ పక్షం", "మాసికం", "వ్రత సమాప్తి"]
     },
     "hi": {
       "name": "स्वयंपाक दान",
       "deity": "श्री महाविष्णु और पितृ देवता",
       "short_description": "पवित्र दिनों पर और पितरों की स्मृति में संकल्पपूर्वक ब्राह्मण को बिना पकाई भोजन सामग्री का दान करने की पारंपरिक विधि।",
       "description": "पंडित जी परिवार से आचमन करवाकर अवसर और दान के उद्देश्य का संकल्प करवाते हैं। चावल, दाल, सब्ज़ियाँ, घी, फल और अन्य बिना पकाई सामग्री से युक्त स्वयंपाक को तांबूल और दक्षिणा के साथ सजाकर निर्धारित मंत्रों से दान किया जाता है। दान ग्रहण करने वाले के आशीर्वाद के साथ विधि संपन्न होती है।",
       "significance": "किसी भी रूप में अन्नदान को महान पुण्य माना जाता है; स्वयंपाक अमावस्या और पितृ पक्ष जैसे पवित्र दिनों पर, और प्रायः दिवंगत पितरों की स्मृति में अर्पित किया जाता है।",
       "occasions": ["अमावस्या", "पितृ पक्ष (महालय)", "मासिक श्राद्ध", "व्रत समापन"]
     }
   }$j$),

  ('samvatsarikam', 'Samvatsarikam (Annual Death Anniversary Ritual)', 'सांवत्सरिक श्राद्धम्', 'traditional-rituals',
   'Pitru Devatas (Departed Ancestors)',
   array['Annual Tithi of Passing', 'Abdikam', 'Pitru Karya'],
   'The annual shraddha rite performed on the tithi of a loved one''s passing, in solemn remembrance of the departed.',
   'Performed on the tithi of the person''s passing, the rite begins with Achamanam and Sankalpam by the kartha, who wears the darbha pavitram. Brahmanas representing the Vishwedevas and the Pitru Devatas are respectfully invited and honoured, and the Pandit guides the kartha through the Agnaukaranam offering, pinda pradanam and tarpanam with black sesame and water. The rite closes with bhojanam, dakshina and tamboolam for the Brahmanas, and prayers for the peace of the departed.',
   'Samvatsarikam is a sacred duty of the descendants towards the Pitru Devatas, performed with shraddha (faith and reverence) to honour the departed and pray for their peace.',
   180, 5100, 35,
   $j${
     "te": {
       "name": "సంవత్సరీకం",
       "deity": "పితృదేవతలు",
       "short_description": "ప్రియమైనవారు పరమపదించిన తిథి నాడు ప్రతి సంవత్సరం శ్రద్ధతో, వారి స్మరణలో నిర్వహించే శ్రాద్ధ కర్మ.",
       "description": "పరమపదించిన తిథి నాడు కర్త దర్భ పవిత్రం ధరించి ఆచమనం, సంకల్పంతో కర్మ ప్రారంభిస్తారు. విశ్వేదేవతలకు, పితృదేవతలకు ప్రతినిధులుగా భోక్తలను గౌరవపూర్వకంగా ఆహ్వానించి పూజించగా, పురోహితులు కర్తతో అగ్నౌకరణం, పిండ ప్రదానం మరియు నల్ల నువ్వులు, జలంతో తర్పణం చేయిస్తారు. భోక్తలకు భోజనం, దక్షిణ, తాంబూలం సమర్పించి, దివంగతుల ఆత్మశాంతి కోసం ప్రార్థనలతో కర్మ ముగుస్తుంది.",
       "significance": "సంవత్సరీకం పితృదేవతల పట్ల సంతానం యొక్క పవిత్ర కర్తవ్యం; దివంగతులను గౌరవిస్తూ, వారి ఆత్మశాంతి కోసం శ్రద్ధాభక్తులతో దీన్ని నిర్వహిస్తారు.",
       "occasions": ["సంవత్సర తిథి", "ఆబ్దికం", "పితృ కార్యం"]
     },
     "hi": {
       "name": "सांवत्सरिक श्राद्ध (वार्षिक श्राद्ध)",
       "deity": "पितृ देवता (दिवंगत पूर्वज)",
       "short_description": "प्रियजन के देहावसान की तिथि पर प्रतिवर्ष श्रद्धापूर्वक, उनकी स्मृति में किया जाने वाला श्राद्ध कर्म।",
       "description": "देहावसान की तिथि पर कर्ता कुश की पवित्री धारण करके आचमन और संकल्प से कर्म आरंभ करते हैं। विश्वेदेव और पितृ देवताओं के प्रतिनिधि रूप में ब्राह्मणों को आदरपूर्वक आमंत्रित करके उनका पूजन किया जाता है, और पंडित जी कर्ता से अग्नौकरण, पिंडदान तथा काले तिल और जल से तर्पण करवाते हैं। ब्राह्मणों को भोजन, दक्षिणा और तांबूल अर्पित करके दिवंगत आत्मा की शांति की प्रार्थना के साथ कर्म संपन्न होता है।",
       "significance": "सांवत्सरिक श्राद्ध पितरों के प्रति संतान का पवित्र कर्तव्य है, जिसे दिवंगत के सम्मान और उनकी आत्मा की शांति के लिए श्रद्धा और भक्ति से किया जाता है।",
       "occasions": ["वार्षिक पुण्यतिथि", "आब्दिक श्राद्ध", "पितृ कार्य"]
     }
   }$j$),

  ('pitru-tarpanam', 'Pitru Tarpanam', 'पितृ तर्पणम्', 'traditional-rituals',
   'Pitru Devatas (Departed Ancestors)',
   array['Amavasya', 'Mahalaya Paksham', 'Grahanam (Eclipse)', 'Sankranti'],
   'The offering of water and black sesame to the departed ancestors, in remembrance and gratitude.',
   'The Pandit guides the kartha through Achamanam, the wearing of the darbha pavitram and a Sankalpam stating the gotram and the names of the departed. With the sacred thread worn over the right shoulder (prachinaveeti), water mixed with black sesame is offered through darbha grass to three generations of paternal and maternal ancestors, each remembered by name with the prescribed mantras. The rite closes with prayers for the peace of all departed souls, including those who have no one to remember them.',
   'Tarpanam is a simple yet sacred act of remembrance and gratitude to the ancestors, traditionally performed on Amavasya, during Mahalaya Paksham and at the time of eclipses.',
   60, 2100, 36,
   $j${
     "te": {
       "name": "పితృ తర్పణం",
       "deity": "పితృదేవతలు",
       "short_description": "దివంగత పితృదేవతలకు స్మరణతో, కృతజ్ఞతతో నల్ల నువ్వులు, జలం సమర్పించే తర్పణ కర్మ.",
       "description": "పురోహితులు కర్తతో ఆచమనం చేయించి, దర్భ పవిత్రం ధరింపజేసి, గోత్రం మరియు దివంగతుల పేర్లతో సంకల్పం చెప్పిస్తారు. యజ్ఞోపవీతాన్ని కుడి భుజంపై (ప్రాచీనావీతిగా) ధరించి, పితృ వర్గం మరియు మాతామహ వర్గంలోని మూడు తరాల పెద్దలను పేరుపేరునా స్మరిస్తూ, నిర్దేశిత మంత్రాలతో దర్భల మీదుగా నల్ల నువ్వులు కలిపిన జలాన్ని సమర్పిస్తారు. తమను స్మరించేవారు లేని ఆత్మలతో సహా దివంగతులందరి శాంతి కోసం ప్రార్థనతో కర్మ ముగుస్తుంది.",
       "significance": "తర్పణం పితృదేవతల పట్ల స్మరణ, కృతజ్ఞతలను తెలిపే సరళమైన కానీ పవిత్రమైన కర్మ; అమావాస్య, మహాలయ పక్షం మరియు గ్రహణ సమయాలలో సంప్రదాయంగా చేస్తారు.",
       "occasions": ["అమావాస్య", "మహాలయ పక్షం", "గ్రహణం", "సంక్రాంతి"]
     },
     "hi": {
       "name": "पितृ तर्पण",
       "deity": "पितृ देवता (दिवंगत पूर्वज)",
       "short_description": "दिवंगत पितरों की स्मृति और कृतज्ञता में काले तिल और जल अर्पित करने का तर्पण कर्म।",
       "description": "पंडित जी कर्ता से आचमन करवाकर कुश की पवित्री धारण करवाते हैं और गोत्र व दिवंगतों के नाम के साथ संकल्प करवाते हैं। यज्ञोपवीत को दाहिने कंधे पर (प्राचीनावीती) धारण करके पितृ पक्ष और मातामह पक्ष की तीन पीढ़ियों का नाम लेकर स्मरण करते हुए, निर्धारित मंत्रों के साथ कुश के माध्यम से काले तिल मिला जल अर्पित किया जाता है। जिनका स्मरण करने वाला कोई नहीं है, उन आत्माओं सहित सभी दिवंगतों की शांति की प्रार्थना के साथ कर्म संपन्न होता है।",
       "significance": "तर्पण पितरों के प्रति स्मरण और कृतज्ञता का सरल किंतु पवित्र कर्म है, जो परंपरागत रूप से अमावस्या, पितृ पक्ष और ग्रहण के समय किया जाता है।",
       "occasions": ["अमावस्या", "पितृ पक्ष (महालय)", "ग्रहण", "संक्रांति"]
     }
   }$j$),

  ('pinda-pradanam', 'Pinda Pradanam', 'पिण्ड प्रदानम्', 'traditional-rituals',
   'Pitru Devatas (Departed Ancestors)',
   array['Mahalaya Paksham', 'Amavasya', 'Annual Shraddha', 'At Sacred Tirthas'],
   'The solemn offering of pindas to the departed ancestors, made with reverence and prayers for their peace.',
   'After Achamanam, Sankalpam and the wearing of the darbha pavitram, the Pandit guides the kartha in preparing pindas — rice balls mixed with black sesame, ghee and honey. The pindas are placed on darbha grass and offered with water, sesame and flowers to three generations of the departed, each remembered by name and gotram with the prescribed mantras. After tarpanam and prayers for their peace, the pindas are respectfully given to cows or crows, or immersed in flowing water, as per family tradition.',
   'Pinda Pradanam is an act of remembrance and gratitude through which descendants honour their ancestors and pray for their peace; it is performed with reverence during shraddha, Mahalaya Paksham or at sacred tirthas.',
   120, 3100, 37,
   $j${
     "te": {
       "name": "పిండ ప్రదానం",
       "deity": "పితృదేవతలు",
       "short_description": "దివంగత పితృదేవతలకు శ్రద్ధతో పిండాలను సమర్పిస్తూ, వారి ఆత్మశాంతి కోసం ప్రార్థించే పవిత్ర కర్మ.",
       "description": "ఆచమనం, సంకల్పం మరియు దర్భ పవిత్ర ధారణ తర్వాత పురోహితులు కర్తతో నల్ల నువ్వులు, నెయ్యి, తేనె కలిపిన అన్నంతో పిండాలను సిద్ధం చేయిస్తారు. ఆ పిండాలను దర్భలపై ఉంచి, మూడు తరాల దివంగతులను పేరు, గోత్రాలతో స్మరిస్తూ, నిర్దేశిత మంత్రాలతో జలం, నువ్వులు, పుష్పాలతో సమర్పిస్తారు. తర్పణం మరియు వారి శాంతి కోసం ప్రార్థనల తర్వాత, కుటుంబ ఆచారం ప్రకారం పిండాలను గోవులకు లేదా కాకులకు గౌరవంగా సమర్పిస్తారు, లేదా ప్రవహించే నీటిలో నిమజ్జనం చేస్తారు.",
       "significance": "పిండ ప్రదానం సంతానం తమ పితృదేవతలను స్మరిస్తూ, కృతజ్ఞతతో వారి ఆత్మశాంతి కోసం ప్రార్థించే కర్మ; శ్రాద్ధ సమయంలో, మహాలయ పక్షంలో లేదా పుణ్యక్షేత్రాలలో శ్రద్ధతో నిర్వహిస్తారు.",
       "occasions": ["మహాలయ పక్షం", "అమావాస్య", "శ్రాద్ధం", "పుణ్యక్షేత్రాలలో"]
     },
     "hi": {
       "name": "पिंड प्रदान (पिंडदान)",
       "deity": "पितृ देवता (दिवंगत पूर्वज)",
       "short_description": "दिवंगत पितरों को श्रद्धापूर्वक पिंड अर्पित करके उनकी आत्मा की शांति के लिए प्रार्थना करने का पवित्र कर्म।",
       "description": "आचमन, संकल्प और कुश की पवित्री धारण करने के बाद पंडित जी कर्ता से काले तिल, घी और शहद मिले चावल के पिंड तैयार करवाते हैं। इन पिंडों को कुश पर रखकर, तीन पीढ़ियों के दिवंगतों का नाम और गोत्र लेकर स्मरण करते हुए, निर्धारित मंत्रों के साथ जल, तिल और पुष्प सहित अर्पित किया जाता है। तर्पण और उनकी शांति की प्रार्थना के बाद, परिवार की परंपरा के अनुसार पिंड गाय या कौओं को आदरपूर्वक दिए जाते हैं, अथवा बहते जल में प्रवाहित किए जाते हैं।",
       "significance": "पिंडदान स्मरण और कृतज्ञता का कर्म है, जिसके द्वारा वंशज अपने पितरों का सम्मान करते हैं और उनकी शांति की प्रार्थना करते हैं; इसे श्राद्ध, पितृ पक्ष या पवित्र तीर्थों पर श्रद्धापूर्वक किया जाता है।",
       "occasions": ["पितृ पक्ष (महालय)", "अमावस्या", "श्राद्ध", "पवित्र तीर्थों पर"]
     }
   }$j$),

  ('nootana-vastra-alankaram', 'Nootana Vastra Alankaram (New Clothes Decoration)', 'नूतन वस्त्रालङ्कारः', 'traditional-rituals',
   'Deity of Your Choice (Home Shrine)',
   array['Ugadi', 'Sankranti', 'Deepavali', 'Birthdays'],
   'Offering new clothes to the Lord and receiving them back as His blessing, on festivals and new beginnings.',
   'After Ganapathi pooja and Sankalpam, the Pandit sanctifies the new clothes with a touch of turmeric and kumkuma and a sprinkling of sacred water. The deity in the home shrine is adorned with a new vastram and decorated with flowers (alankaram), and the family''s new clothes are placed at the Lord''s feet to be blessed. The seva concludes with ashtottara archana, naivedyam and mangala harathi, after which the family receive the blessed clothes.',
   'Offering new clothes to the Lord first and then wearing them as His prasadam is an expression of gratitude and humility, seeking blessings for the new season or new beginning.',
   45, 1100, 38,
   $j${
     "te": {
       "name": "నూతన వస్త్రాలంకరణ",
       "deity": "మీ ఇష్టదైవం (ఇంటి పూజా మందిరం)",
       "short_description": "పండుగలు, శుభ సందర్భాలలో నూతన వస్త్రాలను ముందుగా దేవునికి సమర్పించి, ప్రసాదంగా స్వీకరించే సంప్రదాయ సేవ.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు నూతన వస్త్రాలకు పసుపు, కుంకుమ అద్ది, పవిత్ర జలంతో ప్రోక్షణ చేస్తారు. ఇంటి పూజా మందిరంలోని దేవునికి నూతన వస్త్రం సమర్పించి పుష్పాలతో అలంకారం చేస్తారు; కుటుంబ సభ్యుల కొత్త బట్టలను స్వామి పాదాల వద్ద ఉంచి ఆశీర్వాదం కోరుతారు. అష్టోత్తర శతనామార్చన, నైవేద్యం మరియు మంగళ హారతి తర్వాత కుటుంబ సభ్యులు ఆ వస్త్రాలను ప్రసాదంగా స్వీకరిస్తారు.",
       "significance": "కొత్త బట్టలను ముందుగా భగవంతునికి సమర్పించి, ఆపై ఆయన ప్రసాదంగా ధరించడం కృతజ్ఞత, వినయాలకు సంకేతం; నూతన ఆరంభాలకు దైవాశీస్సులు కోరుతూ ఈ సేవ చేస్తారు.",
       "occasions": ["ఉగాది", "సంక్రాంతి", "దీపావళి", "పుట్టినరోజులు"]
     },
     "hi": {
       "name": "नूतन वस्त्रालंकार",
       "deity": "आपके इष्टदेव (घर का पूजा स्थान)",
       "short_description": "पर्वों और शुभ अवसरों पर नए वस्त्र पहले भगवान को अर्पित करके उन्हें प्रसाद रूप में ग्रहण करने की पारंपरिक सेवा।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी नए वस्त्रों पर हल्दी-कुमकुम लगाकर पवित्र जल से उनका प्रोक्षण करते हैं। घर के पूजा स्थान में विराजमान देवता को नया वस्त्र अर्पित करके पुष्पों से श्रृंगार किया जाता है, और परिवार के नए कपड़े आशीर्वाद के लिए भगवान के चरणों में रखे जाते हैं। अष्टोत्तर शतनामार्चन, नैवेद्य और मंगल आरती के बाद परिवारजन उन वस्त्रों को प्रसाद रूप में ग्रहण करते हैं।",
       "significance": "नए वस्त्र पहले भगवान को अर्पित करके फिर उनके प्रसाद रूप में पहनना कृतज्ञता और विनम्रता का भाव है, जो नए आरंभ के लिए दैवी आशीर्वाद माँगता है।",
       "occasions": ["उगादि", "मकर संक्रांति", "दीपावली", "जन्मदिन"]
     }
   }$j$),

  ('linga-aaradhana', 'Linga Aaradhana', 'लिङ्गाराधनम्', 'traditional-rituals',
   'Lord Shiva (Shivalingam)',
   array['Mondays (Somavaram)', 'Pradosham', 'Karthika Masam', 'Maha Shivaratri'],
   'Devotional worship of the Shivalingam with abhishekam, bilva archana and the Panchakshari mantra.',
   'After Ganapathi pooja and Sankalpam, the Pandit performs a simple abhishekam of the Shivalingam with water, milk and other sacred dravyas while chanting the Panchakshari mantra, Om Namah Shivaya. The Lingam is adorned with vibhuti, chandanam and flowers, and bilva archana is offered with the Shiva Ashtottara Shatanamavali. The aaradhana concludes with naivedyam, mangala harathi and mantra pushpam.',
   'The Shivalingam represents the formless, infinite Parameswara; worshipping it with devotion is a cherished path to peace of mind and the grace of Lord Shiva.',
   60, 1500, 39,
   $j${
     "te": {
       "name": "లింగారాధన",
       "deity": "పరమేశ్వరుడు (శివలింగం)",
       "short_description": "అభిషేకం, బిల్వార్చన మరియు పంచాక్షరీ మంత్రంతో శివలింగాన్ని భక్తితో ఆరాధించే పూజ.",
       "description": "గణపతి పూజ మరియు సంకల్పం తర్వాత పురోహితులు ఓం నమః శివాయ అనే పంచాక్షరీ మంత్రం జపిస్తూ జలం, పాలు మొదలైన పవిత్ర ద్రవ్యాలతో శివలింగానికి అభిషేకం చేస్తారు. విభూతి, చందనం, పుష్పాలతో లింగాన్ని అలంకరించి, శివ అష్టోత్తర శతనామావళితో బిల్వార్చన చేస్తారు. నైవేద్యం, మంగళ హారతి మరియు మంత్రపుష్పంతో ఆరాధన సంపూర్ణమవుతుంది.",
       "significance": "శివలింగం నిరాకారుడు, అనంతుడు అయిన పరమేశ్వరునికి ప్రతీక; భక్తితో లింగారాధన చేయడం మనశ్శాంతికి, శివానుగ్రహానికి ప్రీతికరమైన మార్గం.",
       "occasions": ["సోమవారం", "ప్రదోషం", "కార్తీక మాసం", "మహా శివరాత్రి"]
     },
     "hi": {
       "name": "लिंगाराधना",
       "deity": "भगवान शिव (शिवलिंग)",
       "short_description": "अभिषेक, बिल्वार्चन और पंचाक्षरी मंत्र के साथ शिवलिंग की भक्तिपूर्ण आराधना।",
       "description": "गणपति पूजा और संकल्प के बाद पंडित जी ॐ नमः शिवाय पंचाक्षरी मंत्र का जाप करते हुए जल, दूध और अन्य पवित्र द्रव्यों से शिवलिंग का अभिषेक करते हैं। भस्म, चंदन और पुष्पों से शिवलिंग का श्रृंगार करके शिव अष्टोत्तर शतनामावली के साथ बिल्वार्चन किया जाता है। नैवेद्य, मंगल आरती और मंत्रपुष्प के साथ आराधना संपन्न होती है।",
       "significance": "शिवलिंग निराकार और अनंत परमेश्वर का प्रतीक है; भक्ति से इसकी आराधना मन की शांति और भगवान शिव की कृपा का प्रिय मार्ग है।",
       "occasions": ["सोमवार", "प्रदोष", "कार्तिक मास", "महाशिवरात्रि"]
     }
   }$j$)

) as v(slug, name, name_sanskrit, category_slug, deity, occasions, short_description, description,
       significance, duration, dakshina, sort_order, tr)
join public.pooja_categories c on c.slug = v.category_slug
on conflict (slug) do update set
  name              = excluded.name,
  name_sanskrit     = excluded.name_sanskrit,
  category_id       = excluded.category_id,
  deity             = excluded.deity,
  occasions         = excluded.occasions,
  short_description = excluded.short_description,
  description       = excluded.description,
  significance      = excluded.significance,
  duration_minutes  = excluded.duration_minutes,
  base_dakshina     = excluded.base_dakshina,
  is_active         = excluded.is_active,
  sort_order        = excluded.sort_order,
  translations      = excluded.translations;
  -- samagri_kit_price intentionally not updated (derived by trigger from pooja_samagri_map)

-- -------------------------------------------------------------------------------------
-- Retire Vastu Shanti (hidden, not deleted) and move it off the old category
-- -------------------------------------------------------------------------------------
update public.poojas
   set is_active   = false,
       category_id = (select id from public.pooja_categories where slug = 'ceremonies')
 where slug = 'vastu-shanti';

-- -------------------------------------------------------------------------------------
-- Remove old categories that no pooja references any more
-- -------------------------------------------------------------------------------------
delete from public.pooja_categories c
 where c.slug not in ('poojas-vrathams', 'ceremonies', 'homams-special', 'traditional-rituals')
   and not exists (select 1 from public.poojas p where p.category_id = c.id);
