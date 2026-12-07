-- =====================================================================================
-- Samagri catalog v2 — the client's 39 pooja checklists (English/Telugu/Hindi).
--  * New items (sellable ones priced indicatively; household items price 0 = "keep ready at home")
--  * Telugu + Hindi names and pack labels for every item (samagri_items.translations)
--  * Per-pooja checklists. Existing checklist rows are kept; only missing items are added.
-- Run AFTER seed_catalog_poojas.sql (needs the 39 pooja slugs). Idempotent.
-- NOTE: re-running refreshes item names/translations, but never overwrites prices or pack sizes.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1) New items:  slug | English | Telugu | Hindi | category | ₹ price | pack (English)
-- -------------------------------------------------------------------------------------
create temp table _new_items (slug text primary key, name text, te text, hi text, category text, price integer, pack text);
insert into _new_items values
  -- deity photos / idols / yantras
  ('lakshmi-photo',              'Lakshmi Devi Photo / Idol',              'లక్ష్మీదేవి చిత్రం / విగ్రహం',            'लक्ष्मी देवी चित्र / मूर्ति',          'Vessels, Cloth & Idols', 300, '1 framed photo'),
  ('durga-photo',                'Durga Devi Photo / Idol',                'దుర్గాదేవి చిత్రం / విగ్రహం',             'दुर्गा देवी चित्र / मूर्ति',           'Vessels, Cloth & Idols', 300, '1 framed photo'),
  ('kedareswara-photo',          'Kedareswara Swamy (Shiva) Photo',        'కేదారేశ్వర స్వామి చిత్రం',               'केदारेश्वर (शिव) चित्र',              'Vessels, Cloth & Idols', 250, '1 framed photo'),
  ('uma-maheshwara-photo',       'Uma Maheshwara Photo / Idols',           'ఉమా మహేశ్వరుల చిత్రం / విగ్రహాలు',       'उमा महेश्वर चित्र / मूर्तियाँ',        'Vessels, Cloth & Idols', 350, '1 framed photo'),
  ('varalakshmi-face',           'Varalakshmi Ammavari Face (Mukham)',     'వరలక్ష్మి అమ్మవారి ముఖం',                'वरलक्ष्मी देवी मुख',                  'Vessels, Cloth & Idols', 450, '1 piece'),
  ('hanuman-idol',               'Sri Anjaneya Swamy Idol',                'శ్రీ ఆంజనేయ స్వామి విగ్రహం',              'श्री हनुमान जी की मूर्ति',            'Vessels, Cloth & Idols', 350, '1 idol'),
  ('saraswati-photo',            'Saraswati Devi Photo',                   'సరస్వతీ దేవి చిత్రం',                    'सरस्वती देवी चित्र',                  'Vessels, Cloth & Idols', 250, '1 framed photo'),
  ('guru-paduka',                'Guru Photo / Padukas',                   'గురువుగారి చిత్రం / పాదుకలు',            'गुरु चित्र / पादुका',                 'Vessels, Cloth & Idols', 400, '1 pair'),
  ('srinivasa-padmavathi-photo', 'Srinivasa & Padmavathi Photos / Idols',  'శ్రీనివాస పద్మావతి చిత్రాలు / విగ్రహాలు', 'श्रीनिवास-पद्मावती चित्र / मूर्तियाँ',  'Vessels, Cloth & Idols', 600, '1 set'),
  ('navagraha-photo',            'Navagraha Photo / Idols Set',            'నవగ్రహ చిత్రాలు / విగ్రహాలు',           'नवग्रह चित्र / मूर्ति सेट',            'Vessels, Cloth & Idols', 450, '1 set'),
  ('shiva-parvati-idols',        'Shiva & Parvati Idols / Photo',          'శివపార్వతుల విగ్రహాలు / చిత్రం',          'शिव-पार्वती मूर्तियाँ / चित्र',         'Vessels, Cloth & Idols', 450, '1 set'),
  ('deity-photo',                'Ishta Devata Photo / Idol',              'ఇష్టదైవం చిత్రం / విగ్రహం',               'इष्टदेव चित्र / मूर्ति',               'Vessels, Cloth & Idols', 300, '1 framed photo'),
  ('sudarshana-yantra',          'Sudarshana Yantra / Photo',              'సుదర్శన యంత్రం / చిత్రం',                'सुदर्शन यंत्र / चित्र',                'Vessels, Cloth & Idols', 650, '1 copper yantra'),
  ('devi-yantra',                'Sri Chandi Devi Yantra',                 'శ్రీ చండీ దేవి యంత్రం',                  'श्री चंडी देवी यंत्र',                 'Vessels, Cloth & Idols', 650, '1 copper yantra'),
  -- puja setup
  ('puja-bell',                  'Puja Bell (Ganta)',                      'పూజా గంట',                               'पूजा घंटी',                           'Vessels, Cloth & Idols', 250, '1 bell'),
  ('small-bowls',                'Small Bowls (for Haldi, Kumkum, Chandan, Akshata)', 'చిన్న గిన్నెలు (పసుపు, కుంకుమ, గంధం, అక్షతల కోసం)', 'छोटी कटोरियाँ (हल्दी, कुमकुम, चंदन, अक्षत हेतु)', 'Vessels, Cloth & Idols', 200, 'set of 4'),
  ('puja-mat',                   'Puja Mat (Asana)',                       'పూజా ఆసనం',                              'पूजा आसन',                            'Vessels, Cloth & Idols', 250, '1 mat'),
  ('towel',                      'Clean Cotton Towel',                     'శుభ్రమైన తువ్వాలు',                       'साफ़ सूती तौलिया',                     'Vessels, Cloth & Idols', 150, '1 towel'),
  ('abhishekam-vessel',          'Abhishekam Vessel (for used water)',     'అభిషేక జలం కోసం ప్రత్యేక పాత్ర',          'अभिषेक जल हेतु अलग पात्र',             'Vessels, Cloth & Idols', 350, '1 vessel'),
  ('blouse-piece',               'Blouse Piece / Saree for the Deity',     'అమ్మవారికి రవికె గుడ్డ / చీర',             'देवी हेतु ब्लाउज़ पीस / साड़ी',          'Vessels, Cloth & Idols', 250, '1 piece'),
  ('dhoti',                      'Dhoti (Pancha)',                         'పంచె',                                   'धोती',                                'Vessels, Cloth & Idols', 450, '1 dhoti'),
  ('uttariyam',                  'Uttariyam (Angavastram)',                'ఉత్తరీయం',                               'अंगवस्त्र (उत्तरीय)',                  'Vessels, Cloth & Idols', 300, '1 piece'),
  ('foundation-bricks',          'Shankusthapana Bricks / Stone',          'శంకుస్థాపన ఇటుకలు / రాయి',               'शिलान्यास ईंटें / पत्थर',              'Puja Essentials',        200, 'set of 5'),
  -- essentials
  ('vratham-thread',             'Vratham Thread (Toram)',                 'వ్రత తోరం',                              'व्रत धागा (तोरम)',                    'Puja Essentials',         40, 'pack of 5'),
  ('pasupu-daram',               'Turmeric Sacred Thread (Pasupu Daram)',  'పసుపు దారం',                             'हल्दी लगा पवित्र धागा',                'Puja Essentials',         30, '1 roll'),
  ('bangles',                    'Bangles (Gajulu)',                       'గాజులు',                                 'चूड़ियाँ',                             'Puja Essentials',        120, 'set of 12'),
  ('haldi-kumkum-packets',       'Haldi-Kumkum Packets (for Vayanam)',     'పసుపు-కుంకుమ ప్యాకెట్లు (వాయనం కోసం)',    'हल्दी-कुमकुम पैकेट',                   'Puja Essentials',        100, 'pack of 10'),
  ('jeelakarra-bellam',          'Jeelakarra-Bellam',                      'జీలకర్ర-బెల్లం',                          'जीरा-गुड़ (जीलकर्रा-बेल्लम)',           'Puja Essentials',         60, '1 set'),
  ('rudraksha',                  'Rudraksha Mala',                         'రుద్రాక్ష మాల',                           'रुद्राक्ष माला',                        'Puja Essentials',        350, '1 mala'),
  -- flowers / grains / fruits
  ('lotus',                      'Lotus Flowers',                          'తామర పువ్వులు',                           'कमल के फूल',                          'Flowers & Leaves',       150, 'pack of 5'),
  ('talambralu',                 'Talambralu (Turmeric Rice)',             'తలంబ్రాలు',                              'तलंब्रालु (हल्दी चावल)',               'Grains & Pulses',        150, '1 kg pack'),
  ('rice-flour',                 'Rice Flour (for Pindas)',                'బియ్యప్పిండి',                            'चावल का आटा',                         'Grains & Pulses',         40, '500 g pack'),
  ('lemons',                     'Lemons',                                 'నిమ్మకాయలు',                              'नींबू',                               'Fruits, Sweets & Prasad', 30, 'pack of 5'),
  ('cardamom',                   'Cardamom',                               'యాలకులు',                                'इलायची',                              'Fruits, Sweets & Prasad', 80, '25 g pack'),
  -- havan
  ('palasha-samidha',            'Palasha Samidha',                        'పలాశ సమిధలు',                            'पलाश समिधा',                          'Havan Materials',        150, '1 bundle'),
  ('sruva',                      'Wooden Ladle (Sruva)',                   'స్రువం (చెక్క గరిటె)',                    'स्रुवा (लकड़ी की कलछी)',               'Havan Materials',        250, '1 piece'),
  ('homam-herbs',                'Homa Mulika (Herbs) Set',                'హోమ మూలికలు',                            'होम जड़ी-बूटी सेट',                    'Havan Materials',        300, '1 set'),
  -- books & stationery
  ('durga-saptashati-book',      'Durga Saptashati / Devi Mahatmyam Book', 'దుర్గా సప్తశతి / దేవీ మాహాత్మ్యం పుస్తకం', 'दुर्गा सप्तशती / देवी माहात्म्य पुस्तक', 'Books & Stationery',     250, '1 book'),
  ('rudram-book',                'Sri Rudram–Chamakam Book',               'శ్రీరుద్రం–చమకం పుస్తకం',                'श्री रुद्रम–चमकम पुस्तक',              'Books & Stationery',     200, '1 book'),
  ('mahanyasam-book',            'Mahanyasam Book',                        'మహాన్యాసం పుస్తకం',                       'महान्यास पुस्तक',                      'Books & Stationery',     250, '1 book'),
  ('account-book',               'New Account Book (Khata)',               'కొత్త ఖాతా పుస్తకం',                      'नई बही-खाता पुस्तक',                   'Books & Stationery',     150, '1 book'),
  ('pen',                        'Pen',                                    'కలం',                                    'कलम',                                 'Books & Stationery',      20, '1 pen'),
  ('slate-chalk',                'Slate & Chalk / Notebook & Pencil',      'పలక, బలపం / పుస్తకం, పెన్సిల్',            'स्लेट-चॉक / कॉपी-पेंसिल',               'Books & Stationery',     120, '1 set'),
  -- groceries (Swayampakam)
  ('dal',                        'Toor Dal',                               'కందిపప్పు',                              'अरहर दाल',                            'Groceries (Swayampakam)', 160, '1 kg pack'),
  ('vegetables',                 'Fresh Vegetables (assorted)',            'కూరగాయలు',                              'ताज़ी सब्ज़ियाँ (मिश्रित)',              'Groceries (Swayampakam)', 150, '2 kg'),
  ('tamarind',                   'Tamarind',                               'చింతపండు',                               'इमली',                                'Groceries (Swayampakam)',  60, '250 g pack'),
  ('salt',                       'Salt',                                   'ఉప్పు',                                  'नमक',                                 'Groceries (Swayampakam)',  25, '1 kg pack'),
  ('spices',                     'Spices (Masala Set)',                    'మసాలా దినుసులు',                          'मसाला सेट',                           'Groceries (Swayampakam)', 150, '1 set'),
  ('cooking-oil',                'Cooking Oil',                            'వంట నూనె',                               'खाने का तेल',                         'Groceries (Swayampakam)', 180, '1 litre'),
  -- keep ready at home (not sold)
  ('clean-water',                'Clean Water',                            'శుభ్రమైన నీరు',                           'स्वच्छ जल',                           'Keep Ready at Home', 0, 'arrange at home'),
  ('gotra-details',              'Gotra & Ancestor Names / Details',       'గోత్రం, పితృదేవతల పేర్లు / వివరాలు',      'गोत्र व पूर्वजों के नाम / विवरण',        'Keep Ready at Home', 0, 'arrange at home'),
  ('horoscope-details',          'Janma Nakshatra & Horoscope Details',    'జన్మ నక్షత్రం, జాతక వివరాలు',             'जन्म नक्षत्र व कुंडली विवरण',           'Keep Ready at Home', 0, 'arrange at home'),
  ('site-plan',                  'Site Plan & Marked Location',            'స్థల పటం, గుర్తించిన స్థలం',              'भूखंड का नक्शा व चिह्नित स्थान',         'Keep Ready at Home', 0, 'arrange at home'),
  ('new-clothes',                'New / Clean Clothes (for the person or child)', 'కొత్త / శుభ్రమైన బట్టలు',          'नए / स्वच्छ वस्त्र',                    'Keep Ready at Home', 0, 'arrange at home'),
  ('mangalyam',                  'Mangalyam / Mangalsutra',                'మాంగల్యం',                               'मंगलसूत्र',                            'Keep Ready at Home', 0, 'arrange at home'),
  ('wedding-ornaments',          'Toe Rings (Mettelu) & Customary Ornaments', 'మెట్టెలు, సంప్రదాయ ఆభరణాలు',          'बिछिया व पारंपरिक आभूषण',               'Keep Ready at Home', 0, 'arrange at home'),
  ('ornaments',                  'Ornaments & Decorative Accessories',     'ఆభరణాలు, అలంకరణ సామగ్రి',               'आभूषण व सजावट सामग्री',                'Keep Ready at Home', 0, 'arrange at home'),
  ('rings',                      'Engagement Rings (if exchanged)',        'ఉంగరాలు (మార్పిడి ఉంటే)',                'सगाई की अंगूठियाँ (यदि हो)',             'Keep Ready at Home', 0, 'arrange at home'),
  ('gift-clothes',               'Cloth Gifts (sarees / dhotis as per family custom)', 'కానుక వస్త్రాలు (కుటుంబ ఆచారం ప్రకారం)', 'वस्त्र उपहार (पारिवारिक परंपरा अनुसार)', 'Keep Ready at Home', 0, 'arrange at home'),
  ('naivedyam',                  'Naivedyam / Prasadam (prepared at home)', 'నైవేద్యం / ప్రసాదం (ఇంట్లో తయారు)',     'नैवेद्य / प्रसाद (घर पर बना)',           'Keep Ready at Home', 0, 'arrange at home'),
  ('cooked-rice',                'Cooked Rice (Annam)',                    'వండిన అన్నం',                             'पका हुआ चावल',                        'Keep Ready at Home', 0, 'arrange at home'),
  ('madhuparkam',                'Madhuparkam (prepared as directed)',     'మధుపర్కం',                               'मधुपर्क',                             'Keep Ready at Home', 0, 'arrange at home'),
  ('silver-spoon',               'Silver Spoon & Small Bowl (for the child)', 'వెండి చెంచా, చిన్న గిన్నె',              'चाँदी का चम्मच व कटोरी',                'Keep Ready at Home', 0, 'arrange at home'),
  ('cradle',                     'Cradle (Uyyala)',                        'ఉయ్యాల',                                'पालना',                               'Keep Ready at Home', 0, 'arrange at home'),
  ('kalyana-mandapam',           'Wedding Canopy / Decorated Platform',    'కళ్యాణ మండపం / అలంకరణ పీఠం',             'विवाह मंडप / सजा हुआ आसन',              'Keep Ready at Home', 0, 'arrange at home'),
  ('mandapam-items',             'Mandapam Decoration & Seating',          'మండప అలంకరణ, ఆసనాలు',                  'मंडप सजावट व आसन',                     'Keep Ready at Home', 0, 'arrange at home'),
  ('business-items',             'Cash Box, Ledger & Tools to be Blessed', 'నగదు పెట్టె, లెడ్జర్, పరికరాలు',           'कैश बॉक्स, बही व औज़ार',                'Keep Ready at Home', 0, 'arrange at home'),
  ('cooking-vessels',            'Cooking Vessels, Ladles & Serving Items', 'వంట పాత్రలు, గరిటెలు, వడ్డించే సామగ్రి',    'बर्तन, कलछी व परोसने का सामान',          'Keep Ready at Home', 0, 'arrange at home'),
  ('stove',                      'Stove Arrangement (for boiling milk)',   'పాలు పొంగించడానికి పొయ్యి ఏర్పాటు',       'दूध उबालने हेतु चूल्हे की व्यवस्था',      'Keep Ready at Home', 0, 'arrange at home'),
  ('bhiksha-items',              'Bhiksha & Acharya Items (as directed by the priest)', 'భిక్షా సామగ్రి (పురోహితుని సూచన ప్రకారం)', 'भिक्षा व आचार्य सामग्री (पुरोहित के निर्देशानुसार)', 'Keep Ready at Home', 0, 'arrange at home'),
  ('priest-specified',           'Other Items as Specified by the Priest', 'పురోహితుడు సూచించిన ఇతర వస్తువులు',       'पुरोहित द्वारा बताई गई अन्य सामग्री',     'Keep Ready at Home', 0, 'arrange at home'),
  ('soil',                       'Soil (Mrittika)',                        'మట్టి (మృత్తిక)',                         'मिट्टी (मृत्तिका)',                     'Keep Ready at Home', 0, 'arrange at home');

insert into public.samagri_items (slug, name, name_hindi, category, price, pack_label, is_available)
select slug, name, hi, category, price, pack, true from _new_items
on conflict (slug) do update set name = excluded.name, name_hindi = excluded.name_hindi, category = excluded.category;

-- -------------------------------------------------------------------------------------
-- 2) Telugu names for the original 80 items (Hindi comes from name_hindi)
-- -------------------------------------------------------------------------------------
create temp table _te_names (slug text primary key, te text);
insert into _te_names values
  ('haldi','పసుపు'), ('kumkum','కుంకుమ'), ('chandan','గంధం'), ('sindoor','సింధూరం'), ('abir-gulal','అబీర్, గులాల్'),
  ('akshat','అక్షతలు'), ('supari','వక్కలు'), ('kapoor','కర్పూరం'), ('agarbatti','అగరబత్తీలు'), ('dhoop','సాంబ్రాణి / ధూపం'),
  ('ghee','ఆవు నెయ్యి'), ('til-oil','నువ్వుల నూనె'), ('cotton-wicks','వత్తులు'), ('janeu','యజ్ఞోపవీతం (జంధ్యం)'), ('mauli','కలవ దారం (మౌళి)'),
  ('gangajal','గంగాజలం'), ('ittar','అత్తరు'), ('vibhuti','విభూతి'), ('pancharatna','పంచరత్నాలు'), ('coins','దక్షిణ నాణేలు'),
  ('matchbox','అగ్గిపెట్టె'), ('marigold','బంతి పూలు'), ('garlands','పూలమాలలు'), ('red-hibiscus','ఎర్ర మందార పూలు'), ('white-flowers','తెల్ల పూలు (మల్లెలు)'),
  ('mango-leaves','మామిడి ఆకులు'), ('betel-leaves','తమలపాకులు'), ('durva','గరిక'), ('bilva','బిల్వ పత్రాలు'), ('tulsi','తులసి దళాలు'),
  ('banana-leaves','అరటి ఆకులు'), ('banana-stems','అరటి బోదెలు'), ('dhatura','ఉమ్మెత్త పూలు'), ('kusha','దర్భలు'), ('rice','బియ్యం'),
  ('wheat','గోధుమలు'), ('navadhanya','నవధాన్యాలు'), ('black-til','నల్ల నువ్వులు'), ('jau','యవలు (బార్లీ)'), ('poha','అటుకులు'),
  ('laja','పేలాలు'), ('coconut','కొబ్బరికాయ'), ('dry-coconut','ఎండు కొబ్బరి (గోల)'), ('fruits','పండ్లు (5 రకాలు)'), ('bananas','అరటిపండ్లు'),
  ('panchmeva','పంచ మేవా (డ్రై ఫ్రూట్స్)'), ('mishri','పటిక బెల్లం'), ('jaggery','బెల్లం'), ('sweets','నైవేద్యానికి స్వీట్లు'), ('modak','ఉండ్రాళ్ళు / మోదకాలు'),
  ('sugarcane','చెరకు ముక్కలు'), ('sooji','బొంబాయి రవ్వ'), ('sugar','చక్కెర'), ('milk','ఆవు పాలు'), ('curd','పెరుగు'),
  ('honey','తేనె'), ('sugarcane-juice','చెరకు రసం'), ('tender-coconut','లేత కొబ్బరి నీళ్ళు'), ('rose-water','పన్నీరు'), ('havan-samagri','హోమ సామగ్రి మిశ్రమం'),
  ('mango-wood','మామిడి సమిధలు'), ('navagraha-samidha','నవగ్రహ సమిధలు'), ('guggul','గుగ్గిలం'), ('cow-dung-cakes','పిడకలు'), ('havan-kund','హోమకుండం'),
  ('kalash','కలశం (రాగి / ఇత్తడి)'), ('red-cloth','ఎర్ర వస్త్రం'), ('yellow-cloth','పసుపు వస్త్రం'), ('white-cloth','తెల్ల వస్త్రం'), ('navagraha-cloth','నవగ్రహ వస్త్రాలు (9 రంగులు)'),
  ('puja-thali','పూజా పళ్ళెం'), ('diya','ప్రమిదలు / దీపాలు'), ('panchapatra','పంచపాత్ర, ఉద్ధరిణి'), ('chowki','పూజా పీఠం'), ('ganesh-idol','గణపతి విగ్రహం / చిత్రం'),
  ('satyanarayana-photo','సత్యనారాయణ స్వామి చిత్రం / విగ్రహం'), ('shivling','శివలింగం (నర్మదేశ్వర)'), ('vastu-yantra','వాస్తు పురుష యంత్రం'), ('new-vessel','పాలు పొంగించడానికి కొత్త పాత్ర'), ('rangoli','ముగ్గు రంగులు');

-- -------------------------------------------------------------------------------------
-- 3) Pack-label translations (by English label)
-- -------------------------------------------------------------------------------------
create temp table _packs (label text primary key, te text, hi text);
insert into _packs values
  ('1 pack','1 ప్యాక్','1 पैक'), ('1 pack each','ఒక్కొక్కటి 1 ప్యాక్','प्रत्येक 1 पैक'), ('50 g pack','50 గ్రా. ప్యాక్','50 ग्राम पैक'),
  ('100 g pack','100 గ్రా. ప్యాక్','100 ग्राम पैक'), ('250 g pack','250 గ్రా. ప్యాక్','250 ग्राम पैक'), ('500 g pack','500 గ్రా. ప్యాక్','500 ग्राम पैक'),
  ('25 g pack','25 గ్రా. ప్యాక్','25 ग्राम पैक'), ('1 kg pack','1 కిలో ప్యాక్','1 किलो पैक'), ('1 kg bundle','1 కిలో కట్ట','1 किलो गट्ठर'),
  ('500 g','500 గ్రా.','500 ग्राम'), ('500 g jar','500 గ్రా. డబ్బా','500 ग्राम जार'), ('500 g box','500 గ్రా. డబ్బా','500 ग्राम डिब्बा'),
  ('250 g cup','250 గ్రా. కప్పు','250 ग्राम कप'), ('250 g bottle','250 గ్రా. సీసా','250 ग्राम बोतल'), ('250 ml bottle','250 మి.లీ. సీసా','250 मि.ली. बोतल'),
  ('1 litre','1 లీటరు','1 लीटर'), ('2 kg','2 కిలోలు','2 किलो'), ('pack of 5','5 ప్యాక్','5 का पैक'), ('pack of 10','10 ప్యాక్','10 का पैक'),
  ('pack of 11','11 ప్యాక్','11 का पैक'), ('pack of 54','54 పూలు','54 फूल'), ('pack of 8 pieces','8 ముక్కలు','8 टुकड़े'),
  ('bundle of 11','11 ఆకుల కట్ట','11 पत्तों का गट्ठा'), ('108 leaves','108 పత్రాలు','108 पत्ते'), ('box of 11','11 ఉండ్రాళ్ళ డబ్బా','11 का डिब्बा'),
  ('1 bunch','1 కట్ట','1 गुच्छा'), ('1 bundle','1 కట్ట','1 गट्ठर'), ('1 stem','1 బోదె','1 तना'), ('1 dozen','1 డజను','1 दर्जन'),
  ('1 coconut','1 కొబ్బరికాయ','1 नारियल'), ('1 gola','1 గోల','1 गोला'), ('1 tender coconut','1 లేత కొబ్బరి','1 कच्चा नारियल'),
  ('1 basket (5 varieties)','1 బుట్ట (5 రకాలు)','1 टोकरी (5 प्रकार)'), ('1 set','1 సెట్','1 सेट'), ('1 set (9 grains)','1 సెట్ (9 ధాన్యాలు)','1 सेट (9 अनाज)'),
  ('1 set (9 woods)','1 సెట్ (9 సమిధలు)','1 सेट (9 समिधाएँ)'), ('1 set (9 colours)','1 సెట్ (9 రంగులు)','1 सेट (9 रंग)'), ('set of 4','4 గిన్నెల సెట్','4 का सेट'),
  ('set of 5','5 సెట్','5 का सेट'), ('set of 12','12 సెట్','12 का सेट'), ('1 pair','1 జత','1 जोड़ा'), ('1 roll','1 ఉండ','1 गोला'),
  ('1 bottle','1 సీసా','1 बोतल'), ('1 small bottle','1 చిన్న సీసా','1 छोटी शीशी'), ('1 box','1 పెట్టె','1 डिब्बी'), ('1 garland','1 మాల','1 माला'),
  ('1 copper kund','1 రాగి హోమకుండం','1 ताँबे का कुंड'), ('1 copper kalash','1 రాగి కలశం','1 ताँबे का कलश'), ('1 copper yantra','1 రాగి యంత్రం','1 ताँबे का यंत्र'),
  ('1.25 m piece','1.25 మీ. వస్త్రం','1.25 मी. वस्त्र'), ('1 thali','1 పళ్ళెం','1 थाली'), ('1 chowki','1 పీఠం','1 चौकी'), ('1 idol','1 విగ్రహం','1 मूर्ति'),
  ('1 framed photo','1 ఫ్రేమ్ చిత్రం','1 फ्रेम चित्र'), ('1 Narmadeshwar shivling','1 నర్మదేశ్వర శివలింగం','1 नर्मदेश्वर शिवलिंग'), ('1 vessel','1 పాత్ర','1 पात्र'),
  ('1 piece','1 ముక్క','1 नग'), ('1 bell','1 గంట','1 घंटी'), ('1 mat','1 ఆసనం','1 आसन'), ('1 towel','1 తువ్వాలు','1 तौलिया'), ('1 dhoti','1 పంచె','1 धोती'),
  ('1 mala','1 మాల','1 माला'), ('1 book','1 పుస్తకం','1 पुस्तक'), ('1 pen','1 కలం','1 कलम'), ('arrange at home','ఇంట్లో ఏర్పాటు చేసుకోండి','घर पर व्यवस्था करें');

-- -------------------------------------------------------------------------------------
-- 4) Write translations onto every item (names + pack labels)
-- -------------------------------------------------------------------------------------
update public.samagri_items s
   set translations = jsonb_build_object(
         'te', jsonb_strip_nulls(jsonb_build_object(
                 'name', n.te,
                 'pack_label', (select p.te from _packs p where p.label = s.pack_label))),
         'hi', jsonb_strip_nulls(jsonb_build_object(
                 'name', coalesce(n.hi, s.name_hindi),
                 'pack_label', (select p.hi from _packs p where p.label = s.pack_label))))
  from (
    select slug, te, hi from _new_items
    union all
    select t.slug, t.te, null::text from _te_names t
  ) n
 where n.slug = s.slug;

-- -------------------------------------------------------------------------------------
-- 5) Per-pooja checklists from the client's PDF ("?" suffix = optional).
--    The standard puja setup (mat, peetham, plates, panchapatra, bowls, bell, matchbox, towel,
--    abhishekam vessel) is appended to every pooja as optional (unticked in the cart).
-- -------------------------------------------------------------------------------------
create temp table _map (pooja text primary key, items text);
insert into _map values
  ('ganapathi-pooja',             'ganesh-idol haldi kumkum chandan akshat marigold durva betel-leaves supari fruits coconut bananas jaggery modak agarbatti kapoor diya ghee cotton-wicks kalash clean-water mango-leaves kusha rice coins naivedyam'),
  ('lakshmi-devi-pooja',          'lakshmi-photo haldi kumkum chandan akshat marigold lotus garlands betel-leaves supari coconut bananas fruits sweets naivedyam kalash clean-water mango-leaves coins rice red-cloth yellow-cloth diya ghee til-oil cotton-wicks agarbatti kapoor'),
  ('durga-pooja',                 'durga-photo haldi kumkum chandan akshat marigold red-cloth garlands betel-leaves supari coconut fruits bananas jaggery sweets naivedyam lemons? kalash clean-water mango-leaves rice diya ghee til-oil cotton-wicks agarbatti kapoor haldi-kumkum-packets bangles? blouse-piece?'),
  ('kedareswara-vratham',         'kedareswara-photo shivling? haldi kumkum chandan vibhuti akshat marigold bilva garlands betel-leaves supari coconut kalash clean-water mango-leaves vratham-thread white-cloth fruits bananas jaggery naivedyam diya ghee cotton-wicks agarbatti kapoor coins'),
  ('satyanarayana-puja',          'satyanarayana-photo haldi kumkum chandan akshat marigold kalash clean-water mango-leaves coconut yellow-cloth janeu betel-leaves supari bananas fruits tulsi sooji sugar ghee milk cardamom kapoor agarbatti diya cotton-wicks coins'),
  ('uma-maheshwara-vratham',      'uma-maheshwara-photo haldi kumkum chandan vibhuti akshat marigold bilva kalash clean-water mango-leaves coconut white-cloth vratham-thread betel-leaves supari fruits bananas naivedyam diya ghee cotton-wicks agarbatti kapoor coins'),
  ('varalakshmi-vratham',         'varalakshmi-face kalash coconut mango-leaves haldi kumkum chandan akshat marigold lotus garlands pasupu-daram blouse-piece betel-leaves supari bananas fruits jaggery sweets naivedyam diya ghee cotton-wicks agarbatti kapoor'),
  ('aksharabhyasam',              'rice haldi kumkum marigold slate-chalk saraswati-photo ganesh-idol diya agarbatti kapoor fruits coconut betel-leaves supari coins new-clothes naivedyam'),
  ('annaprasana',                 'cooked-rice silver-spoon deity-photo haldi kumkum marigold fruits coconut betel-leaves supari diya agarbatti new-clothes coins'),
  ('anjaneya-swamy-abhishekam',   'hanuman-idol clean-water abhishekam-vessel milk curd honey ghee sugar sindoor? til-oil? betel-leaves tulsi marigold garlands naivedyam bananas coconut supari vibhuti kapoor agarbatti diya white-cloth coins'),
  ('upanayanam',                  'janeu dhoti uttariyam new-clothes palasha-samidha kusha akshat haldi kumkum chandan havan-kund mango-wood ghee havan-samagri rice black-til betel-leaves supari fruits coconut bhiksha-items madhuparkam coins'),
  ('guru-pooja',                  'guru-paduka white-cloth marigold garlands chandan haldi kumkum akshat fruits coconut betel-leaves supari sweets diya ghee cotton-wicks agarbatti kapoor clean-water uttariyam coins naivedyam'),
  ('griha-pravesh',               'ganesh-idol haldi kumkum chandan akshat marigold kalash clean-water mango-leaves coconut rice yellow-cloth milk new-vessel sugar jaggery stove navadhanya foundation-bricks? havan-kund mango-wood ghee kapoor agarbatti fruits coins'),
  ('homam',                       'havan-kund mango-wood kusha sruva ghee havan-samagri rice black-til jau kalash clean-water mango-leaves coconut haldi kumkum marigold fruits betel-leaves supari naivedyam kapoor coins'),
  ('chandi-homam',                'durga-photo devi-yantra? haldi kumkum marigold durga-saptashati-book red-cloth kalash havan-kund mango-wood kusha ghee havan-samagri navadhanya black-til rice fruits coconut betel-leaves supari naivedyam blouse-piece kapoor coins'),
  ('srinivasa-kalyanam',          'srinivasa-padmavathi-photo kalyana-mandapam haldi kumkum chandan akshat marigold garlands mangalyam pasupu-daram yellow-cloth kalash coconut mango-leaves betel-leaves supari fruits naivedyam sweets diya kapoor coins'),
  ('kalyanam',                    'deity-photo kalyana-mandapam haldi kumkum chandan akshat marigold garlands mangalyam yellow-cloth kalash coconut mango-leaves betel-leaves supari fruits naivedyam diya agarbatti kapoor coins'),
  ('vivaham',                     'new-clothes mangalyam wedding-ornaments jeelakarra-bellam talambralu akshat haldi kumkum chandan kalash coconut mango-leaves betel-leaves supari fruits marigold havan-kund mango-wood ghee kusha havan-samagri madhuparkam garlands mandapam-items rice coins'),
  ('parvathi-parameswara-kalyanam','shiva-parvati-idols haldi kumkum chandan vibhuti akshat bilva marigold mangalyam pasupu-daram yellow-cloth garlands kalash clean-water mango-leaves coconut betel-leaves supari fruits naivedyam diya agarbatti kapoor coins'),
  ('nakshatra-shanti',            'horoscope-details navadhanya rice black-til kusha haldi kumkum akshat kalash clean-water mango-leaves coconut white-cloth marigold fruits betel-leaves supari naivedyam priest-specified ghee mango-wood kapoor coins'),
  ('navagraha-shanti',            'navagraha-photo navadhanya rice black-til marigold navagraha-cloth haldi kumkum chandan akshat clean-water kalash fruits coconut betel-leaves supari naivedyam diya ghee cotton-wicks agarbatti kapoor coins'),
  ('namakaranam',                 'new-clothes cradle? rice haldi kumkum akshat marigold deity-photo diya agarbatti kapoor fruits coconut betel-leaves supari sweets silver-spoon coins'),
  ('nischitartham',               'new-clothes rings? betel-leaves supari coconut bananas fruits haldi kumkum chandan akshat marigold garlands gift-clothes blouse-piece sweets diya kapoor coins'),
  ('punyahavachanam',             'kalash clean-water mango-leaves kusha coconut haldi kumkum chandan akshat marigold rice black-til betel-leaves supari milk curd ghee honey diya agarbatti kapoor coins'),
  ('abhishekam',                  'deity-photo shivling? clean-water milk curd honey ghee sugar tender-coconut sugarcane-juice? haldi chandan vibhuti kumkum marigold bilva? tulsi? white-cloth fruits naivedyam diya agarbatti kapoor coins'),
  ('rudra-homam',                 'havan-kund mango-wood kusha sruva ghee black-til rice havan-samagri rudram-book kalash clean-water mango-leaves coconut bilva marigold fruits betel-leaves supari naivedyam kapoor agarbatti diya coins'),
  ('rudrabhishekam',              'shivling abhishekam-vessel clean-water milk curd honey ghee sugar tender-coconut bilva white-flowers chandan vibhuti akshat fruits coconut betel-leaves supari naivedyam diya cotton-wicks agarbatti kapoor white-cloth'),
  ('maha-nyasa-rudrabhishekam',   'shivling abhishekam-vessel clean-water mahanyasam-book rudram-book milk curd honey ghee sugar priest-specified bilva marigold chandan vibhuti akshat white-cloth kalash coconut fruits naivedyam diya agarbatti kapoor coins'),
  ('business-inauguration-pooja', 'ganesh-idol haldi kumkum chandan akshat marigold kalash clean-water mango-leaves coconut red-cloth account-book pen business-items fruits betel-leaves supari sweets naivedyam diya agarbatti kapoor havan-samagri? coins'),
  ('shankusthapana',              'site-plan foundation-bricks ganesh-idol vastu-yantra? haldi kumkum chandan akshat marigold kalash clean-water mango-leaves coconut navadhanya soil milk fruits betel-leaves supari naivedyam havan-kund mango-wood ghee kusha kapoor coins'),
  ('ganapati-homam',              'ganesh-idol haldi kumkum chandan akshat durva havan-kund mango-wood kusha ghee havan-samagri modak jaggery black-til laja kalash clean-water mango-leaves coconut fruits betel-leaves diya agarbatti kapoor coins'),
  ('sudarshana-homam',            'sudarshana-yantra havan-kund mango-wood kusha ghee havan-samagri rice black-til navadhanya homam-herbs kalash clean-water mango-leaves coconut tulsi marigold fruits naivedyam betel-leaves supari diya agarbatti kapoor coins'),
  ('durga-navaratri',             'durga-photo mandapam-items red-cloth marigold garlands haldi kumkum chandan akshat diya betel-leaves supari coconut fruits naivedyam blouse-piece bangles kalash clean-water mango-leaves rice agarbatti kapoor durga-saptashati-book'),
  ('swayampakam',                 'rice dal vegetables tamarind salt spices cooking-oil ghee milk curd jaggery sugar cooking-vessels banana-leaves fruits naivedyam priest-specified'),
  ('samvatsarikam',               'gotra-details kusha black-til rice clean-water jau rice-flour banana-leaves cooking-vessels cooked-rice dal vegetables ghee dhoti coins naivedyam priest-specified'),
  ('pitru-tarpanam',              'black-til clean-water kusha akshat? jau gotra-details dhoti priest-specified'),
  ('pinda-pradanam',              'cooked-rice rice-flour black-til ghee kusha clean-water banana-leaves gotra-details milk? honey? white-cloth coins naivedyam'),
  ('nootana-vastra-alankaram',    'new-clothes haldi kumkum chandan vibhuti akshat marigold garlands ornaments fruits coconut betel-leaves supari naivedyam diya agarbatti kapoor coins'),
  ('linga-aaradhana',             'shivling panchapatra clean-water bilva marigold chandan vibhuti akshat rudraksha? milk? curd? honey? ghee sugar? fruits coconut betel-leaves supari naivedyam diya cotton-wicks agarbatti kapoor white-cloth');

-- Fail loudly on any unknown pooja or item slug
do $$
declare v_bad text;
begin
  select string_agg(m.pooja, ', ') into v_bad from _map m where not exists (select 1 from public.poojas p where p.slug = m.pooja);
  if v_bad is not null then raise exception 'Unknown pooja slugs (run seed_catalog_poojas.sql first): %', v_bad; end if;
  select string_agg(distinct tok, ', ') into v_bad
  from _map m, unnest(regexp_split_to_array(trim(m.items), '\s+')) tok
  where not exists (select 1 from public.samagri_items s where s.slug = rtrim(tok, '?'));
  if v_bad is not null then raise exception 'Unknown samagri slugs: %', v_bad; end if;
end $$;

with tokens as (
  select m.pooja, t.ord, rtrim(t.tok, '?') as item, right(t.tok, 1) = '?' as optional
  from _map m,
       unnest(regexp_split_to_array(
         -- standard setup: on every checklist, but unticked in the cart (most homes already have these)
         trim(m.items) || ' puja-mat? chowki? puja-thali? panchapatra? small-bowls? puja-bell? matchbox towel? abhishekam-vessel?', '\s+'))
       with ordinality as t(tok, ord)
), dedup as (
  select distinct on (pooja, item) pooja, item, optional, ord from tokens order by pooja, item, ord
)
insert into public.pooja_samagri_map (pooja_id, samagri_item_id, quantity, is_optional, note, sort_order, default_qty)
select p.id, s.id, s.pack_label, d.optional, null, 100 + d.ord, 1
from dedup d
join public.poojas p on p.slug = d.pooja
join public.samagri_items s on s.slug = d.item
on conflict (pooja_id, samagri_item_id) do nothing;

drop table _new_items, _te_names, _packs, _map;
