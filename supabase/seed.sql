-- =====================================================================================
-- Yagnika seed: categories, 6 poojas, full samagri master list + per-pooja checklists,
-- and (local only) demo accounts to exercise every flow.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Categories
-- -------------------------------------------------------------------------------------
insert into public.pooja_categories (slug, name, description, sort_order) values
  ('griha-vastu',   'Griha & Vastu',          'Rituals that sanctify a new home, office or plot.', 1),
  ('vrat-katha',    'Vrat & Katha',           'Vows and sacred narrations for gratitude and fulfilment.', 2),
  ('homam-havan',   'Homam & Havan',          'Fire rituals offering ahutis to Agni for the deity.', 3),
  ('abhishekam',    'Abhishekam',             'Ritual bathing of the deity with sacred dravyas.', 4),
  ('shanti-dosha',  'Shanti & Dosha Nivarana','Pacification rituals for planetary and life doshas.', 5)
on conflict (slug) do nothing;

-- -------------------------------------------------------------------------------------
-- Samagri master list
-- -------------------------------------------------------------------------------------
insert into public.samagri_items (slug, name, name_hindi, category, description) values
  -- Puja Essentials
  ('haldi',          'Turmeric Powder (Haldi)',        'हल्दी',          'Puja Essentials', 'Auspicious yellow, used for tilak and Gauri.'),
  ('kumkum',         'Kumkum',                         'कुमकुम',         'Puja Essentials', 'Sacred red powder for tilak and archana.'),
  ('chandan',        'Sandalwood Paste (Chandan)',     'चंदन',           'Puja Essentials', 'Cooling fragrant paste offered to the deity.'),
  ('sindoor',        'Sindoor',                        'सिंदूर',          'Puja Essentials', null),
  ('abir-gulal',     'Abir & Gulal',                   'अबीर गुलाल',     'Puja Essentials', null),
  ('akshat',         'Akshat (Unbroken Rice)',         'अक्षत',           'Puja Essentials', 'Whole rice mixed with turmeric/kumkum.'),
  ('supari',         'Betel Nuts (Supari)',            'सुपारी',          'Puja Essentials', 'Whole nuts; also represent Ganesha in the kalash.'),
  ('kapoor',         'Camphor (Kapoor)',               'कपूर',           'Puja Essentials', 'For aarti.'),
  ('agarbatti',      'Incense Sticks (Agarbatti)',     'अगरबत्ती',       'Puja Essentials', null),
  ('dhoop',          'Dhoop Cones',                    'धूप',            'Puja Essentials', null),
  ('ghee',           'Pure Cow Ghee',                  'शुद्ध घी',        'Puja Essentials', 'For diyas and ahutis.'),
  ('til-oil',        'Sesame Oil (Til Tel)',           'तिल का तेल',     'Puja Essentials', null),
  ('cotton-wicks',   'Cotton Wicks (Batti)',           'रुई बत्ती',       'Puja Essentials', 'Round (phool) and long wicks.'),
  ('janeu',          'Sacred Thread (Yajnopavita)',    'जनेऊ',           'Puja Essentials', null),
  ('mauli',          'Mauli / Kalava',                 'मौली',           'Puja Essentials', 'Red-yellow sacred thread for raksha.'),
  ('gangajal',       'Gangajal',                       'गंगाजल',         'Puja Essentials', 'For shuddhi and sprinkling.'),
  ('ittar',          'Ittar (Natural Perfume)',        'इत्र',            'Puja Essentials', null),
  ('vibhuti',        'Vibhuti (Bhasma)',               'भस्म',           'Puja Essentials', 'Sacred ash for Lord Shiva.'),
  ('pancharatna',    'Pancharatna',                    'पंचरत्न',         'Puja Essentials', 'Five gems placed in the Vastu foundation.'),
  ('coins',          'Coins for Dakshina',             'सिक्के',          'Puja Essentials', null),
  ('matchbox',       'Matchbox',                       'माचिस',          'Puja Essentials', null),
  -- Flowers & Leaves
  ('marigold',       'Marigold Flowers (loose)',       'गेंदे के फूल',     'Flowers & Leaves', null),
  ('garlands',       'Flower Garlands',                'फूलमाला',        'Flowers & Leaves', null),
  ('red-hibiscus',   'Red Hibiscus Flowers',           'गुड़हल',          'Flowers & Leaves', 'Dear to Lord Ganesha.'),
  ('white-flowers',  'White Flowers (Mogra / Kaner)',  'सफेद फूल',       'Flowers & Leaves', null),
  ('mango-leaves',   'Mango Leaves',                   'आम के पत्ते',     'Flowers & Leaves', 'For kalash and toran.'),
  ('betel-leaves',   'Betel Leaves (Paan)',            'पान के पत्ते',     'Flowers & Leaves', null),
  ('durva',          'Durva Grass',                    'दूर्वा',          'Flowers & Leaves', 'Offered to Ganesha in bunches of 21.'),
  ('bilva',          'Bilva Patra',                    'बेलपत्र',         'Flowers & Leaves', 'Three-leaved; sacred to Lord Shiva.'),
  ('tulsi',          'Tulsi Leaves',                   'तुलसी',          'Flowers & Leaves', 'Indispensable for Lord Vishnu.'),
  ('banana-leaves',  'Banana Leaves',                  'केले के पत्ते',    'Flowers & Leaves', null),
  ('banana-stems',   'Banana Plant Stems',             'केले के खंभे',    'Flowers & Leaves', 'For the mandap at the four corners.'),
  ('dhatura',        'Dhatura & Aak Flowers',          'धतूरा',          'Flowers & Leaves', 'Traditional offering to Lord Shiva.'),
  ('kusha',          'Kusha Grass',                    'कुशा',           'Flowers & Leaves', 'For pavitri and purification.'),
  -- Grains & Pulses
  ('rice',           'Raw Rice',                       'चावल',           'Grains & Pulses', 'For kalash base and graha peetha.'),
  ('wheat',          'Wheat',                          'गेहूं',            'Grains & Pulses', null),
  ('navadhanya',     'Navadhanya (Nine Grains)',       'नवधान्य',         'Grains & Pulses', 'Wheat, rice, toor, moong, chana, val, til, urad, kulith — one per graha.'),
  ('black-til',      'Black Sesame Seeds',             'काले तिल',        'Grains & Pulses', null),
  ('jau',            'Barley (Jau)',                   'जौ',             'Grains & Pulses', null),
  ('poha',           'Beaten Rice (Prithuka / Poha)',  'पोहा',           'Grains & Pulses', 'Part of Ashta Dravya.'),
  ('laja',           'Puffed Rice (Laja)',             'लाजा / मुरमुरे',   'Grains & Pulses', 'Part of Ashta Dravya.'),
  -- Fruits, Sweets & Prasad
  ('coconut',        'Coconut (with husk)',            'नारियल',         'Fruits, Sweets & Prasad', null),
  ('dry-coconut',    'Dry Coconut (Gola)',             'गोला',           'Fruits, Sweets & Prasad', 'For Purnahuti.'),
  ('fruits',         'Seasonal Fruits (5 varieties)',  'पंचफल',          'Fruits, Sweets & Prasad', null),
  ('bananas',        'Bananas',                        'केले',           'Fruits, Sweets & Prasad', null),
  ('panchmeva',      'Panchmeva (Dry Fruits)',         'पंचमेवा',         'Fruits, Sweets & Prasad', 'Cashew, almond, raisin, makhana, dry dates.'),
  ('mishri',         'Mishri (Rock Sugar)',            'मिश्री',          'Fruits, Sweets & Prasad', null),
  ('jaggery',        'Jaggery',                        'गुड़',            'Fruits, Sweets & Prasad', null),
  ('sweets',         'Sweets for Naivedya',            'मिठाई',          'Fruits, Sweets & Prasad', null),
  ('modak',          'Modak',                          'मोदक',           'Fruits, Sweets & Prasad', 'Ganesha''s favourite; part of Ashta Dravya.'),
  ('sugarcane',      'Sugarcane Pieces',               'गन्ना',           'Fruits, Sweets & Prasad', 'Part of Ashta Dravya.'),
  ('sooji',          'Semolina (Rava / Sooji)',        'सूजी',           'Fruits, Sweets & Prasad', 'For Sheera prasad.'),
  ('sugar',          'Sugar',                          'चीनी',           'Fruits, Sweets & Prasad', null),
  -- Abhishekam Dravya
  ('milk',           'Cow Milk',                       'दूध',            'Abhishekam Dravya', null),
  ('curd',           'Curd',                           'दही',            'Abhishekam Dravya', null),
  ('honey',          'Honey',                          'शहद',            'Abhishekam Dravya', null),
  ('sugarcane-juice','Sugarcane Juice',                'गन्ने का रस',      'Abhishekam Dravya', null),
  ('tender-coconut', 'Tender Coconut Water',           'नारियल पानी',     'Abhishekam Dravya', null),
  ('rose-water',     'Rose Water',                     'गुलाब जल',        'Abhishekam Dravya', null),
  -- Havan Materials
  ('havan-samagri',  'Havan Samagri Mix',              'हवन सामग्री',      'Havan Materials', null),
  ('mango-wood',     'Mango Wood Samidha',             'आम की लकड़ी',     'Havan Materials', null),
  ('navagraha-samidha','Navagraha Samidha (9 sacred woods)','नवग्रह समिधा', 'Havan Materials', 'Arka, Palasha, Khadira, Apamarga, Ashwattha, Udumbara, Shami, Durva, Kusha.'),
  ('guggul',         'Guggul',                         'गुग्गुल',         'Havan Materials', null),
  ('cow-dung-cakes', 'Cow Dung Cakes (Upla)',          'उपले',           'Havan Materials', null),
  ('havan-kund',     'Havan Kund',                     'हवन कुंड',        'Havan Materials', 'Copper or iron, 1–1.5 ft.'),
  -- Vessels, Cloth & Idols
  ('kalash',         'Kalash (Copper / Brass)',        'कलश',            'Vessels, Cloth & Idols', null),
  ('red-cloth',      'Red Cloth',                      'लाल कपड़ा',       'Vessels, Cloth & Idols', null),
  ('yellow-cloth',   'Yellow Cloth',                   'पीला कपड़ा',      'Vessels, Cloth & Idols', null),
  ('white-cloth',    'White Cloth',                    'सफेद कपड़ा',      'Vessels, Cloth & Idols', null),
  ('navagraha-cloth','Navagraha Cloth Set (9 colours)','नवग्रह वस्त्र',    'Vessels, Cloth & Idols', null),
  ('puja-thali',     'Puja Thali',                     'पूजा थाली',       'Vessels, Cloth & Idols', null),
  ('diya',           'Brass / Clay Diyas',             'दीपक',           'Vessels, Cloth & Idols', null),
  ('panchapatra',    'Panchapatra & Achamani',         'पंचपात्र',         'Vessels, Cloth & Idols', null),
  ('chowki',         'Wooden Chowki',                  'चौकी',           'Vessels, Cloth & Idols', null),
  ('ganesh-idol',    'Ganesha Idol / Photo',           'गणेश प्रतिमा',     'Vessels, Cloth & Idols', null),
  ('satyanarayana-photo','Satyanarayana Photo / Idol', 'सत्यनारायण चित्र', 'Vessels, Cloth & Idols', null),
  ('shivling',       'Shivling (Narmadeshwar)',        'शिवलिंग',         'Vessels, Cloth & Idols', null),
  ('vastu-yantra',   'Vastu Purusha Yantra',           'वास्तु यंत्र',      'Vessels, Cloth & Idols', 'Copper or silver.'),
  ('new-vessel',     'New Vessel for Boiling Milk',    'नया बर्तन',       'Vessels, Cloth & Idols', null),
  ('rangoli',        'Rangoli Colours',                'रंगोली',          'Vessels, Cloth & Idols', null)
on conflict (slug) do nothing;

-- -------------------------------------------------------------------------------------
-- The six poojas
-- -------------------------------------------------------------------------------------
insert into public.poojas (slug, name, name_sanskrit, category_id, deity, occasions, short_description, description, significance, duration_minutes, base_dakshina, samagri_kit_price, sort_order)
select v.slug, v.name, v.name_sanskrit, c.id, v.deity, v.occasions, v.short_description, v.description, v.significance, v.duration, v.dakshina, v.kit, v.sort_order
from (values
  ('griha-pravesh', 'Griha Pravesh Puja', 'गृहप्रवेश पूजा', 'griha-vastu', 'Ganesha, Vastu Purusha & Lakshmi',
   array['Housewarming', 'New Home', 'Shifting Home'],
   'Sanctify and enter your new home with Ganapati puja, Vastu shanti and the milk-boiling ritual.',
   'The Griha Pravesh ceremony begins with Ganapati puja and Punyahavachana (purification), followed by Kalash sthapana, Navagraha puja and Vastu Purusha puja. The family enters with the Kalash, the lady of the house boils milk in a new vessel until it overflows — symbolising abundance — and a short havan concludes with Purnahuti and aarti.',
   'Performed on an auspicious muhurat, it removes negative energies from the dwelling and invites prosperity, health and harmony for the family.',
   180, 5100, 3500, 1),
  ('satyanarayana-puja', 'Satyanarayana Puja', 'श्री सत्यनारायण व्रत कथा', 'vrat-katha', 'Lord Vishnu (Satyanarayana)',
   array['Purnima', 'Housewarming', 'Marriage', 'Birthday', 'Success & Gratitude'],
   'The beloved vrat katha of Lord Vishnu — performed on Purnima and every joyous milestone.',
   'After Ganapati and Navagraha puja, Lord Satyanarayana is worshipped on a mandap of banana stems with Tulsi, Panchamrit and Shodashopachara. The Pandit narrates the five chapters of the Satyanarayana Katha from the Skanda Purana, followed by aarti and distribution of Sheera prasad (rava, ghee, sugar, banana and milk).',
   'Satya (truth) is Narayana. The vrat is undertaken in gratitude and for the fulfilment of wishes, bringing peace and prosperity to the household.',
   150, 3100, 2200, 2),
  ('ganapati-homam', 'Ganapati Homam', 'महागणपति होम', 'homam-havan', 'Lord Ganesha',
   array['New Beginnings', 'Business Opening', 'Vehicle Purchase', 'Chaturthi'],
   'A fire ritual to Mahaganapati with Ashta Dravya to remove obstacles before any new beginning.',
   'Following Sankalpa and Kalash puja, the Pandit invokes Mahaganapati into the sacred fire and offers ahutis of the Ashta Dravya — modak, beaten rice, puffed rice, sugarcane, coconut, sesame, banana and ghee — while chanting the Ganapati Moola Mantra and Ganapati Atharvashirsha. The homam culminates with Purnahuti, aarti and prasad.',
   'Lord Ganesha is Vighnaharta, the remover of obstacles. This homam is performed first before any auspicious undertaking for success and clarity.',
   120, 4100, 2800, 3),
  ('rudrabhishekam', 'Rudrabhishekam', 'रुद्राभिषेक', 'abhishekam', 'Lord Shiva',
   array['Somavara (Monday)', 'Shravan Maas', 'Maha Shivaratri', 'Pradosh', 'Health & Peace'],
   'Abhishekam of the Shivling with Panchamrit to the chanting of Sri Rudram and Chamakam.',
   'The Shivling is bathed in a continuous stream of milk, curd, ghee, honey, sugarcane juice, tender coconut water and Gangajal while the Pandit chants the Sri Rudram (Namakam) and Chamakam from the Krishna Yajurveda. 108 Bilva patras are offered, followed by alankara with vibhuti and chandan, naivedya and aarti.',
   'Rudrabhishekam pacifies the fierce aspect of Shiva, dissolves negative karma and grants health, peace and spiritual progress.',
   150, 5100, 3000, 4),
  ('navagraha-shanti', 'Navagraha Shanti Puja', 'नवग्रह शान्ति', 'shanti-dosha', 'The Nine Grahas',
   array['Graha Dosha', 'Shani Sade Sati', 'Birthday', 'Before Major Decisions'],
   'Pacify all nine planets with graha-specific grains, cloth, samidha and a Navagraha homam.',
   'Each of the nine grahas — Surya, Chandra, Mangala, Budha, Guru, Shukra, Shani, Rahu and Ketu — is invoked on a Navagraha mandala with its own dhanya, coloured cloth and flower. The Pandit chants the Navagraha mantras and performs a homam with the specific samidha of each graha, concluding with Purnahuti and dana.',
   'Balances unfavourable planetary influences in one''s horoscope, removing obstacles in health, career, marriage and finances.',
   180, 6100, 4200, 5),
  ('vastu-shanti', 'Vastu Shanti Puja', 'वास्तु शान्ति', 'griha-vastu', 'Vastu Purusha',
   array['New House', 'New Office', 'Renovation', 'Bhoomi Puja'],
   'Harmonise the five elements of your home or office and appease Vastu Purusha.',
   'The Pandit draws the Vastu Purusha mandala, invokes the 45 Vastu devatas and Vastu Purusha, and performs Kalash and Navagraha puja. A Vastu homam with sesame, barley and ghee is offered, and the Vastu yantra with Pancharatna is installed to correct directional imbalances. The rite ends with Purnahuti, Bali dana and aarti.',
   'Removes doshas arising from construction or directional faults, bringing peace, health and prosperity to the occupants.',
   180, 5500, 3800, 6)
) as v(slug, name, name_sanskrit, category_slug, deity, occasions, short_description, description, significance, duration, dakshina, kit, sort_order)
join public.pooja_categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

-- -------------------------------------------------------------------------------------
-- Per-pooja samagri checklists
-- -------------------------------------------------------------------------------------
insert into public.pooja_samagri_map (pooja_id, samagri_item_id, quantity, is_optional, note, sort_order)
select p.id, s.id, v.qty, v.optional, v.note, v.ord
from (values
  -- Griha Pravesh
  ('griha-pravesh', 'haldi', '100 g', false, null, 1),
  ('griha-pravesh', 'kumkum', '50 g', false, null, 2),
  ('griha-pravesh', 'chandan', '1 small pack', false, null, 3),
  ('griha-pravesh', 'akshat', '250 g', false, null, 4),
  ('griha-pravesh', 'supari', '11 pcs', false, null, 5),
  ('griha-pravesh', 'kapoor', '1 pack', false, null, 6),
  ('griha-pravesh', 'agarbatti', '1 pack', false, null, 7),
  ('griha-pravesh', 'ghee', '500 g', false, 'For diyas and havan', 8),
  ('griha-pravesh', 'cotton-wicks', '1 pack', false, null, 9),
  ('griha-pravesh', 'mauli', '2 rolls', false, null, 10),
  ('griha-pravesh', 'janeu', '2 pcs', false, null, 11),
  ('griha-pravesh', 'gangajal', '1 bottle', false, 'For sprinkling every room', 12),
  ('griha-pravesh', 'coins', '21 pcs', false, null, 13),
  ('griha-pravesh', 'matchbox', '1', false, null, 14),
  ('griha-pravesh', 'marigold', '1 kg', false, null, 20),
  ('griha-pravesh', 'garlands', '4', false, null, 21),
  ('griha-pravesh', 'mango-leaves', '2 bunches', false, 'For main-door toran and kalash', 22),
  ('griha-pravesh', 'betel-leaves', '21', false, null, 23),
  ('griha-pravesh', 'durva', '1 bunch', false, null, 24),
  ('griha-pravesh', 'rice', '2 kg', false, null, 30),
  ('griha-pravesh', 'navadhanya', '250 g', false, null, 31),
  ('griha-pravesh', 'coconut', '3', false, null, 40),
  ('griha-pravesh', 'dry-coconut', '1', false, 'For Purnahuti', 41),
  ('griha-pravesh', 'fruits', '5 varieties, 1 each per plate', false, null, 42),
  ('griha-pravesh', 'panchmeva', '250 g', false, null, 43),
  ('griha-pravesh', 'jaggery', '250 g', false, null, 44),
  ('griha-pravesh', 'sweets', '1 kg', false, null, 45),
  ('griha-pravesh', 'milk', '1 litre', false, 'For the milk-boiling ritual', 50),
  ('griha-pravesh', 'havan-samagri', '1 kg', false, null, 60),
  ('griha-pravesh', 'mango-wood', '2 kg', false, null, 61),
  ('griha-pravesh', 'havan-kund', '1', false, null, 62),
  ('griha-pravesh', 'kalash', '1', false, 'Carried into the home at entry', 70),
  ('griha-pravesh', 'red-cloth', '1.25 m', false, null, 71),
  ('griha-pravesh', 'yellow-cloth', '1.25 m', false, null, 72),
  ('griha-pravesh', 'ganesh-idol', '1', false, null, 73),
  ('griha-pravesh', 'new-vessel', '1', false, 'Brass or steel, for boiling milk', 74),
  ('griha-pravesh', 'diya', '5', false, null, 75),
  ('griha-pravesh', 'puja-thali', '2', false, null, 76),
  ('griha-pravesh', 'chowki', '2', false, null, 77),
  ('griha-pravesh', 'panchapatra', '1 set', false, null, 78),
  ('griha-pravesh', 'rangoli', '1 set', true, 'For the entrance', 79),

  -- Satyanarayana
  ('satyanarayana-puja', 'haldi', '50 g', false, null, 1),
  ('satyanarayana-puja', 'kumkum', '50 g', false, null, 2),
  ('satyanarayana-puja', 'chandan', '1 small pack', false, null, 3),
  ('satyanarayana-puja', 'abir-gulal', '1 pack each', false, null, 4),
  ('satyanarayana-puja', 'akshat', '250 g', false, null, 5),
  ('satyanarayana-puja', 'supari', '11 pcs', false, null, 6),
  ('satyanarayana-puja', 'kapoor', '1 pack', false, null, 7),
  ('satyanarayana-puja', 'agarbatti', '1 pack', false, null, 8),
  ('satyanarayana-puja', 'ghee', '250 g', false, null, 9),
  ('satyanarayana-puja', 'cotton-wicks', '1 pack', false, null, 10),
  ('satyanarayana-puja', 'mauli', '1 roll', false, null, 11),
  ('satyanarayana-puja', 'janeu', '2 pcs', false, null, 12),
  ('satyanarayana-puja', 'gangajal', '1 bottle', false, null, 13),
  ('satyanarayana-puja', 'ittar', '1 small bottle', true, null, 14),
  ('satyanarayana-puja', 'coins', '11 pcs', false, null, 15),
  ('satyanarayana-puja', 'matchbox', '1', false, null, 16),
  ('satyanarayana-puja', 'marigold', '500 g', false, null, 20),
  ('satyanarayana-puja', 'garlands', '3', false, null, 21),
  ('satyanarayana-puja', 'mango-leaves', '1 bunch', false, null, 22),
  ('satyanarayana-puja', 'betel-leaves', '11', false, null, 23),
  ('satyanarayana-puja', 'tulsi', '1 bunch', false, 'Essential — Vishnu puja is incomplete without Tulsi', 24),
  ('satyanarayana-puja', 'banana-stems', '4', false, 'For the four corners of the mandap', 25),
  ('satyanarayana-puja', 'banana-leaves', '2', false, null, 26),
  ('satyanarayana-puja', 'coconut', '2', false, null, 40),
  ('satyanarayana-puja', 'bananas', '1 dozen', false, null, 41),
  ('satyanarayana-puja', 'fruits', '5 varieties', false, null, 42),
  ('satyanarayana-puja', 'panchmeva', '250 g', false, null, 43),
  ('satyanarayana-puja', 'mishri', '100 g', false, null, 44),
  ('satyanarayana-puja', 'sooji', '500 g', false, 'Sheera prasad', 45),
  ('satyanarayana-puja', 'sugar', '500 g', false, 'Sheera prasad and Panchamrit', 46),
  ('satyanarayana-puja', 'milk', '1 litre', false, 'Panchamrit and prasad', 50),
  ('satyanarayana-puja', 'curd', '250 g', false, 'Panchamrit', 51),
  ('satyanarayana-puja', 'honey', '100 g', false, 'Panchamrit', 52),
  ('satyanarayana-puja', 'satyanarayana-photo', '1', false, null, 70),
  ('satyanarayana-puja', 'ganesh-idol', '1', true, null, 71),
  ('satyanarayana-puja', 'kalash', '1', false, null, 72),
  ('satyanarayana-puja', 'yellow-cloth', '1.25 m', false, 'For the Lord''s asana', 73),
  ('satyanarayana-puja', 'red-cloth', '1 m', false, null, 74),
  ('satyanarayana-puja', 'chowki', '1', false, null, 75),
  ('satyanarayana-puja', 'diya', '2', false, null, 76),
  ('satyanarayana-puja', 'puja-thali', '1', false, null, 77),
  ('satyanarayana-puja', 'panchapatra', '1 set', false, null, 78),

  -- Ganapati Homam
  ('ganapati-homam', 'haldi', '50 g', false, null, 1),
  ('ganapati-homam', 'kumkum', '50 g', false, null, 2),
  ('ganapati-homam', 'chandan', '1 small pack', false, null, 3),
  ('ganapati-homam', 'akshat', '250 g', false, null, 4),
  ('ganapati-homam', 'supari', '21 pcs', false, null, 5),
  ('ganapati-homam', 'kapoor', '1 pack', false, null, 6),
  ('ganapati-homam', 'agarbatti', '1 pack', false, null, 7),
  ('ganapati-homam', 'ghee', '1 kg', false, 'Primary ahuti dravya', 8),
  ('ganapati-homam', 'cotton-wicks', '1 pack', false, null, 9),
  ('ganapati-homam', 'mauli', '1 roll', false, null, 10),
  ('ganapati-homam', 'janeu', '2 pcs', false, null, 11),
  ('ganapati-homam', 'gangajal', '1 bottle', false, null, 12),
  ('ganapati-homam', 'coins', '21 pcs', false, null, 13),
  ('ganapati-homam', 'matchbox', '1', false, null, 14),
  ('ganapati-homam', 'red-hibiscus', '108 flowers', false, null, 20),
  ('ganapati-homam', 'marigold', '500 g', false, null, 21),
  ('ganapati-homam', 'garlands', '2', false, null, 22),
  ('ganapati-homam', 'durva', '3 bunches', false, 'Offered in sets of 21 blades', 23),
  ('ganapati-homam', 'mango-leaves', '1 bunch', false, null, 24),
  ('ganapati-homam', 'betel-leaves', '21', false, null, 25),
  ('ganapati-homam', 'rice', '1 kg', false, null, 30),
  ('ganapati-homam', 'black-til', '100 g', false, 'Ashta Dravya', 31),
  ('ganapati-homam', 'poha', '250 g', false, 'Ashta Dravya', 32),
  ('ganapati-homam', 'laja', '250 g', false, 'Ashta Dravya', 33),
  ('ganapati-homam', 'modak', '21', false, 'Ashta Dravya', 40),
  ('ganapati-homam', 'sugarcane', '8 pieces', false, 'Ashta Dravya', 41),
  ('ganapati-homam', 'coconut', '3', false, 'Ashta Dravya', 42),
  ('ganapati-homam', 'dry-coconut', '1', false, 'For Purnahuti', 43),
  ('ganapati-homam', 'bananas', '1 dozen', false, 'Ashta Dravya', 44),
  ('ganapati-homam', 'jaggery', '500 g', false, null, 45),
  ('ganapati-homam', 'fruits', '5 varieties', false, null, 46),
  ('ganapati-homam', 'panchmeva', '250 g', false, null, 47),
  ('ganapati-homam', 'havan-samagri', '1 kg', false, null, 60),
  ('ganapati-homam', 'mango-wood', '3 kg', false, null, 61),
  ('ganapati-homam', 'havan-kund', '1', false, null, 62),
  ('ganapati-homam', 'ganesh-idol', '1', false, null, 70),
  ('ganapati-homam', 'kalash', '1', false, null, 71),
  ('ganapati-homam', 'red-cloth', '1.25 m', false, null, 72),
  ('ganapati-homam', 'diya', '2', false, null, 73),
  ('ganapati-homam', 'puja-thali', '1', false, null, 74),
  ('ganapati-homam', 'chowki', '1', false, null, 75),
  ('ganapati-homam', 'panchapatra', '1 set', false, null, 76),

  -- Rudrabhishekam
  ('rudrabhishekam', 'chandan', '1 small pack', false, null, 1),
  ('rudrabhishekam', 'vibhuti', '1 pack', false, 'For alankara', 2),
  ('rudrabhishekam', 'akshat', '100 g', false, null, 3),
  ('rudrabhishekam', 'supari', '11 pcs', false, null, 4),
  ('rudrabhishekam', 'kapoor', '1 pack', false, null, 5),
  ('rudrabhishekam', 'agarbatti', '1 pack', false, null, 6),
  ('rudrabhishekam', 'dhoop', '1 pack', false, null, 7),
  ('rudrabhishekam', 'ghee', '250 g', false, 'Panchamrit and diya', 8),
  ('rudrabhishekam', 'cotton-wicks', '1 pack', false, null, 9),
  ('rudrabhishekam', 'janeu', '2 pcs', false, null, 10),
  ('rudrabhishekam', 'mauli', '1 roll', false, null, 11),
  ('rudrabhishekam', 'gangajal', '2 bottles', false, 'Final shuddha snana', 12),
  ('rudrabhishekam', 'coins', '11 pcs', false, null, 13),
  ('rudrabhishekam', 'matchbox', '1', false, null, 14),
  ('rudrabhishekam', 'bilva', '108 leaves', false, 'Three-leaved, unbroken', 20),
  ('rudrabhishekam', 'white-flowers', '500 g', false, null, 21),
  ('rudrabhishekam', 'dhatura', '5', true, null, 22),
  ('rudrabhishekam', 'garlands', '2', false, null, 23),
  ('rudrabhishekam', 'betel-leaves', '11', false, null, 24),
  ('rudrabhishekam', 'black-til', '100 g', false, null, 30),
  ('rudrabhishekam', 'coconut', '1', false, null, 40),
  ('rudrabhishekam', 'bananas', '6', false, null, 41),
  ('rudrabhishekam', 'fruits', '5 varieties', false, null, 42),
  ('rudrabhishekam', 'sweets', '500 g', false, null, 43),
  ('rudrabhishekam', 'sugar', '250 g', false, 'Panchamrit', 44),
  ('rudrabhishekam', 'milk', '2 litres', false, 'Abhishekam', 50),
  ('rudrabhishekam', 'curd', '500 g', false, 'Abhishekam', 51),
  ('rudrabhishekam', 'honey', '250 g', false, 'Abhishekam', 52),
  ('rudrabhishekam', 'sugarcane-juice', '1 litre', true, 'Abhishekam', 53),
  ('rudrabhishekam', 'tender-coconut', '2', false, 'Abhishekam', 54),
  ('rudrabhishekam', 'rose-water', '1 bottle', true, null, 55),
  ('rudrabhishekam', 'shivling', '1', false, 'Skip if performing at a temple Shivling', 70),
  ('rudrabhishekam', 'kalash', '1', false, 'For continuous dhara', 71),
  ('rudrabhishekam', 'white-cloth', '1 m', false, null, 72),
  ('rudrabhishekam', 'diya', '5', false, null, 73),
  ('rudrabhishekam', 'puja-thali', '2', false, null, 74),
  ('rudrabhishekam', 'panchapatra', '1 set', false, null, 75),

  -- Navagraha Shanti
  ('navagraha-shanti', 'haldi', '50 g', false, null, 1),
  ('navagraha-shanti', 'kumkum', '50 g', false, null, 2),
  ('navagraha-shanti', 'chandan', '1 small pack', false, null, 3),
  ('navagraha-shanti', 'akshat', '250 g', false, null, 4),
  ('navagraha-shanti', 'supari', '21 pcs', false, null, 5),
  ('navagraha-shanti', 'kapoor', '1 pack', false, null, 6),
  ('navagraha-shanti', 'agarbatti', '1 pack', false, null, 7),
  ('navagraha-shanti', 'dhoop', '1 pack', false, null, 8),
  ('navagraha-shanti', 'ghee', '1 kg', false, 'Homam ahutis', 9),
  ('navagraha-shanti', 'til-oil', '250 ml', false, 'Shani diya', 10),
  ('navagraha-shanti', 'cotton-wicks', '1 pack', false, null, 11),
  ('navagraha-shanti', 'janeu', '2 pcs', false, null, 12),
  ('navagraha-shanti', 'mauli', '1 roll', false, null, 13),
  ('navagraha-shanti', 'gangajal', '1 bottle', false, null, 14),
  ('navagraha-shanti', 'coins', '9 pcs', false, 'One per graha', 15),
  ('navagraha-shanti', 'matchbox', '1', false, null, 16),
  ('navagraha-shanti', 'marigold', '1 kg', false, null, 20),
  ('navagraha-shanti', 'garlands', '3', false, null, 21),
  ('navagraha-shanti', 'mango-leaves', '1 bunch', false, null, 22),
  ('navagraha-shanti', 'betel-leaves', '21', false, null, 23),
  ('navagraha-shanti', 'kusha', '1 bunch', false, null, 24),
  ('navagraha-shanti', 'rice', '2 kg', false, 'For the Navagraha mandala', 30),
  ('navagraha-shanti', 'navadhanya', '9 pouches × 100 g', false, 'One grain per graha', 31),
  ('navagraha-shanti', 'black-til', '250 g', false, null, 32),
  ('navagraha-shanti', 'jau', '250 g', false, null, 33),
  ('navagraha-shanti', 'coconut', '3', false, null, 40),
  ('navagraha-shanti', 'dry-coconut', '1', false, 'For Purnahuti', 41),
  ('navagraha-shanti', 'fruits', '5 varieties', false, null, 42),
  ('navagraha-shanti', 'bananas', '1 dozen', false, null, 43),
  ('navagraha-shanti', 'panchmeva', '250 g', false, null, 44),
  ('navagraha-shanti', 'jaggery', '250 g', false, null, 45),
  ('navagraha-shanti', 'sweets', '500 g', false, null, 46),
  ('navagraha-shanti', 'havan-samagri', '1 kg', false, null, 60),
  ('navagraha-shanti', 'navagraha-samidha', '1 set', false, 'Graha-specific woods', 61),
  ('navagraha-shanti', 'mango-wood', '3 kg', false, null, 62),
  ('navagraha-shanti', 'guggul', '50 g', false, null, 63),
  ('navagraha-shanti', 'havan-kund', '1', false, null, 64),
  ('navagraha-shanti', 'navagraha-cloth', '1 set', false, null, 70),
  ('navagraha-shanti', 'kalash', '1', false, null, 71),
  ('navagraha-shanti', 'red-cloth', '1.25 m', false, null, 72),
  ('navagraha-shanti', 'diya', '9', false, 'One per graha', 73),
  ('navagraha-shanti', 'puja-thali', '2', false, null, 74),
  ('navagraha-shanti', 'chowki', '2', false, null, 75),
  ('navagraha-shanti', 'panchapatra', '1 set', false, null, 76),

  -- Vastu Shanti
  ('vastu-shanti', 'haldi', '100 g', false, null, 1),
  ('vastu-shanti', 'kumkum', '50 g', false, null, 2),
  ('vastu-shanti', 'chandan', '1 small pack', false, null, 3),
  ('vastu-shanti', 'sindoor', '1 small pack', false, null, 4),
  ('vastu-shanti', 'akshat', '250 g', false, null, 5),
  ('vastu-shanti', 'supari', '21 pcs', false, null, 6),
  ('vastu-shanti', 'kapoor', '1 pack', false, null, 7),
  ('vastu-shanti', 'agarbatti', '1 pack', false, null, 8),
  ('vastu-shanti', 'dhoop', '1 pack', false, null, 9),
  ('vastu-shanti', 'ghee', '1 kg', false, 'Homam ahutis', 10),
  ('vastu-shanti', 'cotton-wicks', '1 pack', false, null, 11),
  ('vastu-shanti', 'janeu', '2 pcs', false, null, 12),
  ('vastu-shanti', 'mauli', '2 rolls', false, null, 13),
  ('vastu-shanti', 'gangajal', '1 bottle', false, null, 14),
  ('vastu-shanti', 'pancharatna', '1 set', false, 'Installed with the Vastu yantra', 15),
  ('vastu-shanti', 'coins', '21 pcs', false, null, 16),
  ('vastu-shanti', 'matchbox', '1', false, null, 17),
  ('vastu-shanti', 'marigold', '1 kg', false, null, 20),
  ('vastu-shanti', 'garlands', '4', false, null, 21),
  ('vastu-shanti', 'mango-leaves', '2 bunches', false, null, 22),
  ('vastu-shanti', 'betel-leaves', '21', false, null, 23),
  ('vastu-shanti', 'durva', '1 bunch', false, null, 24),
  ('vastu-shanti', 'kusha', '1 bunch', false, null, 25),
  ('vastu-shanti', 'rice', '2 kg', false, null, 30),
  ('vastu-shanti', 'wheat', '1 kg', false, 'To draw the Vastu mandala', 31),
  ('vastu-shanti', 'navadhanya', '250 g', false, null, 32),
  ('vastu-shanti', 'black-til', '250 g', false, null, 33),
  ('vastu-shanti', 'jau', '250 g', false, null, 34),
  ('vastu-shanti', 'coconut', '3', false, null, 40),
  ('vastu-shanti', 'dry-coconut', '1', false, 'For Purnahuti', 41),
  ('vastu-shanti', 'fruits', '5 varieties', false, null, 42),
  ('vastu-shanti', 'panchmeva', '250 g', false, null, 43),
  ('vastu-shanti', 'sweets', '1 kg', false, null, 44),
  ('vastu-shanti', 'havan-samagri', '1 kg', false, null, 60),
  ('vastu-shanti', 'mango-wood', '3 kg', false, null, 61),
  ('vastu-shanti', 'guggul', '50 g', false, null, 62),
  ('vastu-shanti', 'havan-kund', '1', false, null, 63),
  ('vastu-shanti', 'cow-dung-cakes', '5', true, null, 64),
  ('vastu-shanti', 'vastu-yantra', '1', false, null, 70),
  ('vastu-shanti', 'ganesh-idol', '1', false, null, 71),
  ('vastu-shanti', 'kalash', '1', false, null, 72),
  ('vastu-shanti', 'red-cloth', '1.25 m', false, null, 73),
  ('vastu-shanti', 'white-cloth', '1.25 m', false, null, 74),
  ('vastu-shanti', 'yellow-cloth', '1.25 m', false, null, 75),
  ('vastu-shanti', 'diya', '5', false, null, 76),
  ('vastu-shanti', 'puja-thali', '2', false, null, 77),
  ('vastu-shanti', 'chowki', '2', false, null, 78),
  ('vastu-shanti', 'panchapatra', '1 set', false, null, 79),
  ('vastu-shanti', 'rangoli', '1 set', true, null, 80)
) as v(pooja_slug, item_slug, qty, optional, note, ord)
join public.poojas p on p.slug = v.pooja_slug
join public.samagri_items s on s.slug = v.item_slug
on conflict (pooja_id, samagri_item_id) do nothing;

-- =====================================================================================
-- LOCAL DEMO ACCOUNTS (supabase db reset only — seed.sql is not applied to hosted projects
-- by `supabase db push`). Sign in with Email OTP; codes appear in Mailpit at
-- http://127.0.0.1:54324
--   admin@example.com      → ADMIN
--   devotee@example.com    → USER (Devotee) in Jayanagar, Bengaluru
--   pandit.raghav@example.com, pandit.venkat@example.com → active, verified, paid PRIESTS
--   pandit.mukund@example.com → PRIEST awaiting payment + verification
-- =====================================================================================
do $$
declare
  v_users jsonb := '[
    {"id":"a0000000-0000-4000-8000-000000000001","email":"admin@example.com","name":"Yagnika Admin"},
    {"id":"a0000000-0000-4000-8000-000000000002","email":"devotee@example.com","name":"Ananya Rao"},
    {"id":"a0000000-0000-4000-8000-000000000003","email":"pandit.raghav@example.com","name":"Pt. Raghavendra Sharma"},
    {"id":"a0000000-0000-4000-8000-000000000004","email":"pandit.venkat@example.com","name":"Pt. Venkatesha Bhat"},
    {"id":"a0000000-0000-4000-8000-000000000005","email":"pandit.mukund@example.com","name":"Pt. Mukund Joshi"}
  ]';
  u jsonb;
begin
  for u in select * from jsonb_array_elements(v_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', (u ->> 'id')::uuid, 'authenticated', 'authenticated',
      u ->> 'email', '', now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u ->> 'name'),
      now(), now(), '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), (u ->> 'id')::uuid, u ->> 'id',
      jsonb_build_object('sub', u ->> 'id', 'email', u ->> 'email', 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict do nothing;
  end loop;
end $$;

update public.profiles set role = 'ADMIN'  where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set role = 'USER', phone = '9845012345' where id = 'a0000000-0000-4000-8000-000000000002';
update public.profiles set role = 'PRIEST' where id in ('a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000005');

insert into public.priests (
  id, full_name, phone, gotra, vedic_school, vedic_qualification, languages, specializations,
  years_experience, bio, base_city, base_lat, base_lng, service_radius_km,
  verification_status, verified_at, is_verified_paid, paid_at, rating_avg, rating_count, completed_count
) values
  ('a0000000-0000-4000-8000-000000000003', 'Pt. Raghavendra Sharma', '9880011223', 'Bharadwaja',
   'Sri Shankara Veda Pathashala, Sringeri', 'Krishna Yajurveda (Taittiriya), Kramanta', array['Sanskrit', 'Kannada', 'Hindi', 'English'],
   '{}', 18, 'Trained in the Sringeri parampara; specialises in homams and Rudrabhishekam with full Rudram–Chamakam.',
   'Bengaluru', 12.9306, 77.5835, 25, 'APPROVED', now(), true, now(), 0, 0, 0),
  ('a0000000-0000-4000-8000-000000000004', 'Pt. Venkatesha Bhat', '9900155667', 'Kashyapa',
   'Udupi Sri Krishna Matha Vidyapeetha', 'Rigveda (Shakala), Shrauta', array['Sanskrit', 'Kannada', 'Tulu', 'Telugu'],
   array['griha-pravesh', 'satyanarayana-puja', 'vastu-shanti', 'ganapati-homam'], 12,
   'Known for warm, explanatory Griha Pravesh and Satyanarayana ceremonies for families.',
   'Bengaluru', 13.0035, 77.5710, 20, 'APPROVED', now(), true, now(), 0, 0, 0),
  ('a0000000-0000-4000-8000-000000000005', 'Pt. Mukund Joshi', '9822033445', 'Vasishtha',
   'Vedashastrottejaka Sabha, Pune', 'Shukla Yajurveda (Madhyandina)', array['Sanskrit', 'Marathi', 'Hindi'],
   '{}', 7, 'Navagraha shanti and Vastu rituals as per the Madhyandina tradition.',
   'Bengaluru', 12.9719, 77.6412, 15, 'PENDING', null, false, null, 0, 0, 0)
on conflict (id) do nothing;

insert into public.addresses (user_id, label, contact_name, contact_phone, address_line, locality, city, pincode, lat, lng, is_default)
values ('a0000000-0000-4000-8000-000000000002', 'Home', 'Ananya Rao', '9845012345',
        '42, 3rd Cross, 9th Main, 4th Block', 'Jayanagar', 'Bengaluru', '560011', 12.9250, 77.5938, true)
on conflict do nothing;
