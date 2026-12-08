/**
 * Default deity pictures for poojas (freely licensed: public domain / CC0 / CC BY / CC BY-SA).
 * Files are bundled with the web app under apps/web/public/deities/ and served from `/deities/…`.
 * Priority for a pooja's picture: Admin-uploaded photo (poojas.image_url) → deity picture → generated artwork.
 */
export interface DeityImage {
  /** Site-relative path, e.g. "/deities/ganesha.webp" (4:3) */
  src: string;
  /** English alt text, e.g. "Lord Ganesha" */
  alt: string;
  /** Attribution line shown under the picture, e.g. "Raja Ravi Varma (public domain), via Wikimedia Commons" */
  credit: string;
  /** e.g. "Public domain", "CC BY-SA 4.0" */
  license: string;
  /** Wikimedia Commons file page */
  sourceUrl: string;
}

/** Keyed by deity image id. */
export const DEITY_IMAGES: Record<string, DeityImage> = {
  'ganesha-1': {
    src: '/deities/ganesha-1.webp',
    alt: 'Lord Ganesha',
    credit: 'DNW.. Photos (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ganesha_Idol_during_Festival_in_Maharashtra.jpg',
  },
  'ganesha-2': {
    src: '/deities/ganesha-2.webp',
    alt: 'Lord Ganesha',
    credit: 'Satarker samiksha (CC0), via Wikimedia Commons',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:An_idol_of_Lord_Ganesha_worshipped_at_home.jpg',
  },
  'ganesha-lakshmi-1': {
    src: '/deities/ganesha-lakshmi-1.webp',
    alt: 'Lord Ganesha and Goddess Lakshmi',
    credit: 'Suyash Dwivedi (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Diwali_Ganesh_Laxmi_Puja_001.jpg',
  },
  'lakshmi-1': {
    src: '/deities/lakshmi-1.webp',
    alt: 'Goddess Lakshmi',
    credit: 'Raja Ravi Varma (public domain), via Wikimedia Commons',
    license: 'Public domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Raja_Ravi_Varma,_Goddess_Lakshmi,_1896.jpg',
  },
  'lakshmi-2': {
    src: '/deities/lakshmi-2.webp',
    alt: 'Goddess Lakshmi',
    credit: 'Marajozkee (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lakshmi_Puja_Odisha_India_MB02.jpg',
  },
  'durga-1': {
    src: '/deities/durga-1.webp',
    alt: 'Goddess Durga',
    credit: 'Joydeep (CC BY-SA 3.0), via Wikimedia Commons',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Durga_idol_2011_Burdwan.jpg',
  },
  'durga-2': {
    src: '/deities/durga-2.webp',
    alt: 'Goddess Durga (Mahishasuramardini)',
    credit: 'Wellcome Collection (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Durga_slaying_the_Buffalo_Demon_on_a_stand_within_a_torana_s_Wellcome_V0045020.jpg',
  },
  'durga-3': {
    src: '/deities/durga-3.webp',
    alt: 'Goddess Durga',
    credit: 'M_Sarkar (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Idol_of_Goddess_Durga_(Ceremonial_Worship)_22.jpg',
  },
  'shiva-linga-1': {
    src: '/deities/shiva-linga-1.webp',
    alt: 'Shiva Lingam decorated with flowers',
    credit: 'Tamanpreet Kaur (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shivalinga_at_Shanaleshwara_Swayambhu_Temple.jpg',
  },
  'shiva-linga-2': {
    src: '/deities/shiva-linga-2.webp',
    alt: 'Shiva Lingam',
    credit: 'Jonoikobangali (CC BY-SA 3.0), via Wikimedia Commons',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shivalinga_Nutan_Dal_Arnab_Dutta_2010.JPG',
  },
  'shiva-abhishekam-1': {
    src: '/deities/shiva-abhishekam-1.webp',
    alt: 'Abhishekam of a Shiva Lingam',
    credit: 'SaiKrishna281197 (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shiva_Abhishekam.jpg',
  },
  'shiva-1': {
    src: '/deities/shiva-1.webp',
    alt: 'Lord Shiva',
    credit: 'Gaurav raka (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lord_shiva_idol.jpg',
  },
  'shiva-parvati-1': {
    src: '/deities/shiva-parvati-1.webp',
    alt: 'Lord Shiva and Goddess Parvati',
    credit: 'Jason Khoo (CC BY-SA 2.0), via Wikimedia Commons',
    license: 'CC BY-SA 2.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:(1)_Idols_of_Shiva_and_Parvati.jpg',
  },
  'shiva-parvati-2': {
    src: '/deities/shiva-parvati-2.webp',
    alt: 'Lord Shiva and Goddess Parvati with Lord Ganesha',
    credit: 'Ravi Varma Press; Wellcome Collection (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shiva,_Parvati_and_Ganesha_enthroned_on_Mount_Kailas_with_Na_Wellcome_V0045136.jpg',
  },
  'vishnu-1': {
    src: '/deities/vishnu-1.webp',
    alt: 'Lord Vishnu with Sridevi and Bhudevi',
    credit: 'Ravi Varma Press; Wellcome Collection (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vishnu_flanked_by_two_wives_resting_on_Shesa,_the_serpent_on_Wellcome_V0045133.jpg',
  },
  'venkateswara-1': {
    src: '/deities/venkateswara-1.webp',
    alt: 'Lord Venkateswara (Srinivasa)',
    credit: 'Karsolene (CC BY-SA 3.0), via Wikimedia Commons',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Malekallu_Tirupathi-balaji,_Arsikere.jpg',
  },
  'sudarshana-1': {
    src: '/deities/sudarshana-1.webp',
    alt: 'Sudarshana Chakra',
    credit: 'ScribblingGeek (CC BY-SA 4.0), via Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sudarshana_Chakra_at_Asian_Civilisations_Museum.jpg',
  },
  'navagraha-1': {
    src: '/deities/navagraha-1.webp',
    alt: 'Navagraha idols',
    credit: 'Ramireddy.y (CC BY-SA 3.0), via Wikimedia Commons',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Navagraha_Devalayam.jpg',
  },
  'hanuman-1': {
    src: '/deities/hanuman-1.webp',
    alt: 'Lord Hanuman',
    credit: 'Ravi Varma Press (public domain), via Wikimedia Commons',
    license: 'Public domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hanuman_fetches_the_herb-bearing_mountain,_in_a_print_from_the_Ravi_Varma_Press,_1910%27s.jpg',
  },
  'saraswati-1': {
    src: '/deities/saraswati-1.webp',
    alt: 'Goddess Saraswati',
    credit: 'Raja Ravi Varma; Wellcome Collection (CC BY 4.0), via Wikimedia Commons',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sarasvati_with_her_sitar_and_peacock._Chromolithograph_by_R._Wellcome_V0045121.jpg',
  },
  'sita-rama-1': {
    src: '/deities/sita-rama-1.webp',
    alt: 'Lord Rama and Goddess Sita',
    credit: 'Raja Ravi Varma (public domain), via Wikimedia Commons',
    license: 'Public domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ramapanchayan,_Raja_Ravi_Varma_(Lithograph).jpg',
  },
  'dattatreya-1': {
    src: '/deities/dattatreya-1.webp',
    alt: 'Lord Dattatreya',
    credit: 'Raja Ravi Varma (public domain), via Wikimedia Commons',
    license: 'Public domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Raja_Ravi_Varma_-_Dattatreya.jpg',
  },
};

/** Pooja slug → deity image id (poojas without an entry keep their artwork). */
export const POOJA_DEITY_IMAGE: Record<string, string> = {
  'ganapathi-pooja': 'ganesha-1',
  'ganapati-homam': 'ganesha-2',
  'griha-pravesh': 'ganesha-lakshmi-1',
  'business-inauguration-pooja': 'ganesha-lakshmi-1',
  'lakshmi-devi-pooja': 'lakshmi-1',
  'varalakshmi-vratham': 'lakshmi-2',
  'durga-pooja': 'durga-1',
  'chandi-homam': 'durga-2',
  'durga-navaratri': 'durga-3',
  'kedareswara-vratham': 'shiva-linga-2',
  'linga-aaradhana': 'shiva-linga-1',
  'maha-nyasa-rudrabhishekam': 'shiva-linga-1',
  'rudrabhishekam': 'shiva-abhishekam-1',
  'abhishekam': 'shiva-abhishekam-1',
  'rudra-homam': 'shiva-1',
  'uma-maheshwara-vratham': 'shiva-parvati-1',
  'parvathi-parameswara-kalyanam': 'shiva-parvati-2',
  'satyanarayana-puja': 'vishnu-1',
  'srinivasa-kalyanam': 'venkateswara-1',
  'sudarshana-homam': 'sudarshana-1',
  'navagraha-shanti': 'navagraha-1',
  'nakshatra-shanti': 'navagraha-1',
  'ganesh-navaratri': 'ganesha-1',
  'shanti-pooja': 'navagraha-1',
  'dosha-nivarana': 'navagraha-1',
  'sahasra-lingarchana': 'shiva-linga-2',
  // linga-dharana keeps its artwork: the Ishtalinga is worn on the body, unlike a temple linga
  'anjaneya-swamy-abhishekam': 'hanuman-1',
  'aksharabhyasam': 'saraswati-1',
  'kalyanam': 'sita-rama-1',
  'vivaham': 'sita-rama-1',
  'guru-pooja': 'dattatreya-1',
};

export function poojaDeityImage(slug: string): DeityImage | null {
  const id = POOJA_DEITY_IMAGE[slug];
  return (id && DEITY_IMAGES[id]) || null;
}

/** Prefix for site-relative deity paths on platforms without a web origin (e.g. mobile). */
export function absoluteDeityImageSrc(img: DeityImage, origin: string): string {
  return /^https?:\/\//.test(img.src) ? img.src : origin.replace(/\/$/, '') + img.src;
}
