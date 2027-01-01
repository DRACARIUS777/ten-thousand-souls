// World engine: no DOM. Everything that changes lives in S, a plain JSON-safe object.
const Sim = (() => {
  const POP = 10000, DAY = 1440, YEAR = 10 * DAY; // 10 days per year of age, so lives unfold while you watch
  const GRID = 13, CELL = 4.5, SIZE = GRID * CELL; // city = 13x13 cells; each cell is a 3.2 building plus a street
  const WALK = 1.6, HERO_FLY = 30;

  const CITIES = [
    ['New York', -74, 41, 'en'], ['Los Angeles', -117, 35, 'en'], ['Mexico City', -100, 20, 'es'], ['Bogotá', -74, 5, 'es'],
    ['Lima', -75, -12, 'es'], ['São Paulo', -48, -22, 'pt'], ['Buenos Aires', -61, -35, 'es'], ['London', -1, 52, 'en'],
    ['Madrid', -4, 40, 'es'], ['Berlin', 13, 52, 'de'], ['Rome', 13, 42, 'it'], ['Moscow', 38, 56, 'ru'],
    ['Cairo', 31, 29, 'ar'], ['Lagos', 5, 8, 'ng'], ['Nairobi', 37, -1, 'ke'], ['Johannesburg', 27, -26, 'za'],
    ['Mumbai', 75, 19, 'in'], ['Delhi', 77, 28.6, 'in'], ['Kolkata', 87, 23, 'bn'], ['Bangkok', 101, 15, 'th'],
    ['Jakarta', 108, -7, 'id'], ['Beijing', 115, 40, 'cn'], ['Tokyo', 138.5, 36, 'jp'], ['Sydney', 149, -33, 'en'],
  ].map(([name, lon, lat, pool]) => ({ name, lon, lat, pool, x: (lon + 180) * 10, y: (90 - lat) * 10 }));

  // female first | male first | last
  const NAMES = Object.fromEntries(Object.entries({
    en: 'Emma Olivia Grace Ruby Hazel Nora Ivy Chloe Maya Zoe Alice Tessa|Jack Noah Liam Owen Caleb Felix Henry Miles Theo Marcus Dylan Isaac|Carter Brooks Hayes Bennett Turner Walsh Reed Porter Ellis Morgan Fraser Doyle Whitaker Lane Osborne Price',
    es: 'Lucía Sofía Valeria Camila Elena Carmen Paula Inés Marisol Daniela Rosa Pilar|Mateo Diego Santiago Javier Andrés Pablo Tomás Luis Emilio Rafael Hugo Joaquín|García Morales Torres Vega Rojas Castillo Herrera Ortega Medina Paredes Salazar Núñez Quispe Romero Fuentes Ibarra',
    pt: 'Ana Beatriz Larissa Helena Júlia Marina Clara Fernanda Isabela Teresa Lívia Renata|João Pedro Lucas Gabriel Rafael Thiago Bruno Caio Mateus André Davi Otávio|Silva Souza Oliveira Lima Costa Ribeiro Almeida Barbosa Cardoso Teixeira Moreira Nunes Araújo Pires Rocha Freitas',
    de: 'Anna Lena Marie Greta Frieda Klara Hannah Ida Lotte Mathilda Johanna Elsa|Jonas Lukas Finn Paul Emil Anton Karl Otto Moritz Jakob Oskar Matthias|Müller Schmidt Fischer Weber Wagner Becker Hoffmann Koch Richter Wolf Neumann Braun Krüger Vogel Keller Lorenz',
    it: 'Giulia Chiara Francesca Martina Bianca Alessia Elisa Serena Ginevra Paola Caterina Noemi|Marco Luca Matteo Alessandro Davide Lorenzo Giovanni Enzo Pietro Stefano Nico Dario|Rossi Russo Ferrari Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti Mancini Rizzo Lombardi Moretti',
    ru: 'Anastasia Darya Elena Irina Katya Ludmila Marina Natasha Olga Polina Svetlana Vera|Alexei Boris Dmitri Fyodor Grigori Ivan Kirill Mikhail Nikolai Pavel Sergei Yuri|Shevchenko Chernykh Belykh Sedykh Melnyk Bondar Dolgikh Kovalenko Savchenko Moroz Lysenko Marchenko Tkachenko Zima Kravets Gerasimenko',
    ar: 'Amina Fatima Layla Nour Salma Yasmin Heba Mona Rania Dina Mariam Hana|Ahmed Omar Youssef Karim Hassan Tarek Khaled Mostafa Amr Samir Ziad Adel|Hassan Mansour Farouk Saleh Nasser Shaheen Khalil Fahmy Soliman Aziz Hamdy Zaki Badawi Ghali Rashad Sabry',
    ng: 'Adaeze Ngozi Folake Chioma Amara Yetunde Zainab Ifeoma Bisi Funmi Halima Temi|Chinedu Emeka Tunde Segun Obinna Kunle Ibrahim Femi Uche Musa Ikenna Dayo|Okafor Adeyemi Balogun Eze Okonkwo Bello Nwosu Ogunleye Abubakar Obi Lawal Onyekachi Afolabi Danjuma Ibe Oyelaran',
    ke: 'Wanjiku Achieng Njeri Akinyi Faith Mercy Wambui Naliaka Chebet Esther Zawadi Joy|Kamau Otieno Kipchoge Mwangi Brian Juma Kiprono Ochieng Daniel Mutua Baraka Peter|Njoroge Odhiambo Kariuki Wekesa Kimani Ouma Kiplagat Muthoni Cheruiyot Maina Barasa Omondi Gitau Rotich Nyambura Were',
    za: 'Thandi Nomvula Lerato Zanele Naledi Lindiwe Ayanda Palesa Busi Anika Refilwe Sindi|Sipho Thabo Bongani Themba Kagiso Lwazi Mandla Pieter Tshepo Vusi Jabu Andile|Dlamini Nkosi Khumalo Mokoena Botha Naidoo Zulu Mahlangu Ndlovu Molefe Sithole van Wyk Mthembu Radebe Pillay Maseko'.replace('van Wyk', 'Venter'),
    in: 'Priya Ananya Kavya Meera Neha Pooja Isha Divya Sunita Ritu Lakshmi Aditi|Arjun Rohan Vikram Aarav Karan Rahul Sanjay Amit Nikhil Dev Manish Suresh|Sharma Patel Mehta Gupta Singh Verma Joshi Kulkarni Deshmukh Kapoor Malhotra Yadav Chauhan Nair Shetty Bhatt',
    bn: 'Ananya Moumita Riya Sreya Tanushree Paromita Ishani Madhuri Debjani Mitali Sohini Barnali|Arnab Sourav Anirban Subho Rajat Debashish Sayan Abhijit Partha Kaushik Ritwik Tapan|Banerjee Mukherjee Chatterjee Ghosh Das Sen Bose Dutta Roy Mitra Saha Pal Chakraborty Biswas Mondal Ganguly',
    th: 'Malee Siriporn Kanya Ploy Suda Nong Pim Anong Chanida Dao Wanida Lawan|Somchai Anan Niran Kittisak Prasert Chai Thanom Arthit Wichai Sakda Boon Narong|Srisai Chaiyasit Wongsakul Rattanakul Suwannarat Boonmee Saetang Thongchai Phanit Kaewmanee Jaidee Somboon Intarat Charoen Prasong Meesuk',
    id: 'Putri Dewi Siti Ayu Indah Wulan Ratna Lestari Maya Fitri Nadia Citra|Budi Agus Andi Rizky Dimas Bayu Hendra Joko Eko Fajar Arief Yusuf|Santoso Wijaya Hidayat Pratama Saputra Nugroho Setiawan Kusuma Siregar Gunawan Halim Suharto Permana Lubis Harahap Utomo',
    cn: 'Li Mei Xiu Ying Fang Lan Jing Na Yan Hua Min Qing|Wei Jun Ming Lei Hao Bo Chen Tao Feng Gang Peng Yong|Wang Zhang Liu Yang Huang Zhao Wu Zhou Xu Sun Ma Zhu Hu Guo Lin Gao',
    jp: 'Yui Sakura Hana Aoi Rin Mio Haruka Emi Naomi Keiko Akari Yuna|Haruto Sota Ren Kaito Daiki Kenji Takumi Hiroshi Yuto Shin Riku Makoto|Sato Suzuki Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Kato Yoshida Yamada Sasaki Mori Ikeda Hayashi',
  }).map(([k, v]) => [k, v.split('|').map(s => s.split(' '))]));
  const SKIN = { en: [0, 5], es: [1, 3], pt: [1, 5], de: [0, 2], it: [0, 2], ru: [0, 1], ar: [2, 3], ng: [4, 5], ke: [4, 5], za: [2, 5], in: [2, 4], bn: [2, 4], th: [1, 3], id: [2, 3], cn: [0, 2], jp: [0, 1] };

  const JOBS = [
    ['Teacher', 'school', 60], ['Nurse', 'hospital', 62], ['Doctor', 'hospital', 110], ['Shopkeeper', 'shop', 48], ['Barista', 'cafe', 40],
    ['Chef', 'cafe', 55], ['Gardener', 'park', 45], ['Engineer', 'work', 90], ['Programmer', 'work', 95], ['Electrician', 'work', 65],
    ['Journalist', 'work', 58], ['Architect', 'work', 85], ['Tailor', 'work', 46], ['Courier', 'work', 42], ['Police officer', 'work', 64],
    ['Scientist', 'work', 88], ['Musician', 'work', 38], ['Accountant', 'work', 70], ['Painter', 'work', 36], ['Mechanic', 'work', 57],
  ];
  const TRAITS = ['cheerful', 'grumpy', 'brave', 'anxious', 'generous', 'ambitious', 'lazy', 'curious', 'romantic', 'loyal', 'shy', 'chatty'];
  const PLACE = { plaza: 'Hero Plaza', hospital: 'hospital', school: 'school', work: 'workplace', shop: 'market', cafe: 'café', park: 'park', home: 'home' };
  const RARITY = ['Common', 'Rare', 'Epic', 'Mythic'], ODDS = [0.6, 0.28, 0.1, 0.02], PITY_EPIC = 15, PITY_MYTHIC = 60, COST = 100;
  const BASE = [[10, 200], [13, 250], [18, 330], [27, 460]];

  // key, name, side, rarity, ability, signature move, line, [body, cape, accent], headgear
  const CHARS = [
    ['lamp', 'Lamplighter', 'h', 0, 'stun', 'Flashbulb', 'Somebody has to leave a light on.', ['#f3b51b', '#7a4a12', '#fff4b8'], 'hat'],
    ['kettle', 'Kid Kettle', 'h', 0, 'strike', 'Full Boil', 'I run hot. Doctor says it is fine.', ['#c2452f', '#eee9db', '#9fd9e6'], 'helmet'],
    ['umbrella', 'Big Umbrella', 'h', 0, 'guard', 'Everyone Under', 'Room for one more under here.', ['#2f5d86', '#16325f', '#e3a72f'], 'hat'],
    ['dandelion', 'Doctor Dandelion', 'h', 0, 'mend', 'Deep Breath', 'Breathe in. Now hold still.', ['#ffffff', '#5aa845', '#e3a72f'], 'leaf'],
    ['saltwing', 'Saltwing', 'h', 1, 'storm', 'Gull Squall', 'I came as soon as the wind turned.', ['#4bb7c6', '#ffffff', '#ff7a45'], 'wings'],
    ['auntie', 'Iron Auntie', 'h', 1, 'guard', 'Kitchen Door', 'You will not touch my street.', ['#7d8894', '#b84a6e', '#e3a72f'], 'bun'],
    ['echo', 'Echo Fox', 'h', 1, 'stun', 'Say That Again', 'You heard me the first time. And the second.', ['#cf6d2e', '#5a2b0d', '#ffffff'], 'ears'],
    ['harvest', 'Harvest Moon', 'h', 1, 'mend', 'Second Helping', 'Eat something. Then we fight.', ['#b8862b', '#6d3fa0', '#fff1b0'], 'halo'],
    ['monsoon', 'Monsoon', 'h', 2, 'storm', 'First Rain', 'The city needed washing anyway.', ['#1b6f8f', '#123a63', '#8ff0ff'], 'hood'],
    ['paper', 'Paper Tiger', 'h', 2, 'strike', 'Thousand Folds', 'Go on. Call me harmless.', ['#efe9d6', '#dd7a2c', '#1a1a1a'], 'ears'],
    ['granite', 'Granite Saint', 'h', 2, 'guard', 'Old Foundation', 'I was here before the city.', ['#8d8a80', '#c9a227', '#ffffff'], 'halo'],
    ['daybreak', 'Daybreak', 'h', 3, 'storm', 'Noon Everywhere', 'Good morning. All of you.', ['#e3a72f', '#ff5a36', '#ffffff'], 'crown'],
    ['rust', 'Rust Rat', 'v', 0, 'drain', 'Gnaw Through', 'Nice bridge. Shame about the bolts.', ['#a4552a', '#4a2a1a', '#ffb36b'], 'ears'],
    ['mildew', 'Mister Mildew', 'v', 0, 'stun', 'Damp Handshake', 'I do so love a neglected corner.', ['#6f8f5a', '#3c4a2e', '#d8e6a8'], 'hat'],
    ['jill', 'Jackdaw Jill', 'v', 0, 'strike', 'Smash and Grab', 'If it shines, it is mine.', ['#2b2b33', '#59506e', '#f3f3f3'], 'beak'],
    ['boiler', 'Boiler Boy', 'v', 0, 'strike', 'Pressure Drop', 'Ask me what this valve does!', ['#c4472c', '#3b3b3b', '#ffcf5c'], 'helmet'],
    ['landlord', 'The Landlord', 'v', 1, 'guard', 'Final Notice', 'Rent is due. From everybody.', ['#4b3a6b', '#1f1730', '#e3c14a'], 'hat'],
    ['widow', 'Static Widow', 'v', 1, 'stun', 'Dead Channel', 'You are breaking up.', ['#5b5f73', '#d2d6e8', '#ff4fa0'], 'spikes'],
    ['compost', 'Count Compost', 'v', 1, 'drain', 'Return to Soil', 'Everything comes back to me.', ['#5b4023', '#2f4a1e', '#a8d05a'], 'leaf'],
    ['needle', 'Needlepoint', 'v', 1, 'strike', 'Loose Thread', 'One pull and you all unravel.', ['#c22a5b', '#f0e2e8', '#2b1020'], 'spikes'],
    ['tide', 'Black Tide', 'v', 2, 'storm', 'Low Water Mark', 'The coast is only a suggestion.', ['#12232e', '#1f5f6b', '#7fe3d2'], 'hood'],
    ['hollow', 'Hollow Queen', 'v', 2, 'drain', 'Empty Throne', 'Kneel. It saves time.', ['#e9e4f2', '#5c1f4f', '#ff4060'], 'crown'],
    ['magpie', 'General Magpie', 'v', 2, 'strike', 'Forward, All', 'I collect cities.', ['#f4f4f4', '#111111', '#2f5d86'], 'beak'],
    ['winter', 'The Last Winter', 'v', 3, 'storm', 'Long Night', 'It was always going to end quietly.', ['#cfeaf5', '#5d8fb5', '#ffffff'], 'horns'],
  ].map(([key, name, side, rar, abil, move, line, col, head]) => ({ key, name, side, rar, abil, move, line, col, head }));
  const CHAR = Object.fromEntries(CHARS.map(c => [c.key, c]));
  const ABILITY = {
    strike: 'Critical hits land for double damage', guard: 'Takes 40% less damage and shields bystanders', mend: 'Heals the most hurt ally',
    stun: 'Can make a rival lose a turn', drain: 'Heals from the damage dealt', storm: 'Hits every rival at once',
  };

  // lesser things that come through a breach: they fight like villains and dissolve afterwards
  const BEASTS = [
    ['mawl', 'Mawl', 'strike', 'Both Fists', '', ['#7a3b2e', '#3a1c17', '#ffb36b'], 'horns', '#a4553f', 9, 190],
    ['skitter', 'Skitterling', 'strike', 'Ankle Bite', '', ['#3b4a2f', '#1f2a18', '#c8e86a'], 'ears', '#6f8f4a', 11, 130],
    ['gloam', 'Gloam', 'stun', 'Lights Out', '', ['#2a2f4a', '#141726', '#9fb4ff'], 'hood', '#4b5580', 8, 160],
    ['gristle', 'Gristle', 'guard', 'Thick Hide', '', ['#8d7f74', '#4d423b', '#e8ddd0'], 'spikes', '#b09c8c', 7, 240],
    ['leech', 'Lanternleech', 'drain', 'Slow Sip', '', ['#5e1f55', '#2b0d28', '#ff7ac8'], 'leaf', '#8a3b80', 9, 170],
    ['caw', 'Rift Crow', 'storm', 'Black Flurry', '', ['#22262b', '#3d2b52', '#e3a72f'], 'beak', '#4a5058', 8, 150],
  ].map(([key, name, abil, move, line, col, head, skin, pow, hp]) => ({ key, name, side: 'v', rar: 0, abil, move, line, col, head, skin, pow, hp, beast: true }));
  for (const b of BEASTS) CHAR[b.key] = b;
  const CRUEL = { smite: 3, plague: 8, meteor: 10 }; // how far each pushes alignment towards Dread
  const M = () => globalThis.Meta, price = act => globalThis.Balance?.miracle[act] || 0;
  const poor = act => price(act) > 0 && M()?.can?.({ faith: price(act) }) === false;
  function miracle(act, city) {
    if (price(act)) M()?.pay?.({ faith: price(act) });
    if (CRUEL[act]) M()?.align?.(-CRUEL[act]);
    const g = S.g, cap = globalThis.Balance?.miracleBelief; if (!g || !cap) return;
    const hour = Math.floor((g.tick || 0) / 3600000), all = g.miracles || (g.miracles = {}); // real time, never S.t
    const e = all[city]?.[0] === hour ? all[city] : (all[city] = [hour, 0]), d = Math.min(cap.perAct, cap.perCityPerHour - e[1]);
    if (d > 0) { e[1] += d; M()?.belief?.(city, d); }
  }

  let S = null, living = [], due = []; // derived from S: who is alive, and when each id next needs a decision
  function index() { living = S.people.filter(p => !p.dead); S.alive = living.length; }
  function wake(p, t) { p.until = t; due[p.id] = t; }

  // ---- helpers ----
  function R() { // mulberry32, state kept in S so a loaded game continues exactly
    S.rng = (S.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const age = p => ((p.dead ? p.dead.t : S.t) - p.born) / YEAR;
  const P = id => S.people[id];
  const alive = id => id != null && !S.people[id].dead;
  const onEarth = id => alive(id) && !S.people[id].away;
  const localMin = (c, t = S.t) => t + Math.round(CITIES[c].lon * 4) + DAY; // +DAY keeps it positive
  const jobName = p => { const a = age(p); return a < 5 ? 'Toddler' : a < 18 ? 'Student' : a >= 68 ? 'Retired' : p.job < 0 ? 'Looking for work' : JOBS[p.job][0]; };
  const bld = (c, b) => S.cities[c].b[b];
  const ofKind = (c, k) => { const r = []; S.cities[c].b.forEach((b, i) => { if (b.k === k) r.push(i); }); return r; };
  function note(p, text) {
    p.log.unshift([S.t, text]); if (p.log.length > 14) p.log.pop();
    if (S.follows.includes(p.id)) news(p.name + ': ' + text, p.city, { p: p.id });
  }
  function news(text, city, ref) { S.news.unshift({ n: ++S.seq, t: S.t, text, city, ref: ref || null }); if (S.news.length > 60) S.news.pop(); }
  function effect(kind, x, y) { S.fx.push({ kind, x, y, t: S.t }); if (S.fx.length > 20) S.fx.shift(); }
  const mood = (p, d) => { p.mood = clamp(p.mood + d, 0, 100); };

  // ---- geometry ----
  const ox = c => CITIES[c].x - SIZE / 2, oy = c => CITIES[c].y - SIZE / 2;
  const spotX = (c, b, id) => ox(c) + bld(c, b).c * CELL + 0.45 + ((id * 7919) % 97) / 97 * 2.3;
  const spotY = (c, b, id) => oy(c) + bld(c, b).r * CELL + 0.8 + ((id * 104729) % 89) / 89 * 2.1;
  const pts = new Float64Array(12), out = { x: 0, y: 0, dx: 0 };
  function route(p) { // building -> street -> cross street -> street -> building
    const c = p.city, X = ox(c), Y = oy(c), b = bld(c, p.b);
    const sy = Y + clamp(Math.floor((p.fy - Y) / CELL), 0, GRID - 1) * CELL + 3.85;
    const ty = Y + b.r * CELL + 3.85, tx = X + b.c * CELL + 1.6;
    const vx = X + b.c * CELL + (p.fx < tx ? -0.65 : 3.85);
    pts[0] = p.fx; pts[1] = p.fy; pts[2] = p.fx; pts[3] = sy; pts[4] = vx; pts[5] = sy; pts[6] = vx; pts[7] = ty; pts[8] = tx; pts[9] = ty;
    pts[10] = spotX(c, p.b, p.id); pts[11] = spotY(c, p.b, p.id);
    let len = 0;
    for (let i = 2; i < 12; i += 2) len += Math.abs(pts[i] - pts[i - 2]) + Math.abs(pts[i + 1] - pts[i - 1]);
    return len;
  }
  function pos(p, t = S.t) { // returns a shared object: copy it if you keep it
    if (t >= p.t1) { out.x = spotX(p.city, p.b, p.id); out.y = spotY(p.city, p.b, p.id); out.dx = 0; return out; }
    const k = clamp((t - p.t0) / (p.t1 - p.t0), 0, 1);
    if (p.fly) {
      const x = spotX(p.city, p.b, p.id), y = spotY(p.city, p.b, p.id);
      out.x = p.fx + (x - p.fx) * k; out.y = p.fy + (y - p.fy) * k; out.dx = x - p.fx; return out;
    }
    let left = route(p) * k;
    for (let i = 2; i < 12; i += 2) {
      const dx = pts[i] - pts[i - 2], dy = pts[i + 1] - pts[i - 1], l = Math.abs(dx) + Math.abs(dy);
      if (left <= l && l > 0) { const f = left / l; out.x = pts[i - 2] + dx * f; out.y = pts[i - 1] + dy * f; out.dx = dx; return out; }
      left -= l;
    }
    out.x = pts[10]; out.y = pts[11]; out.dx = 0; return out;
  }

  // ---- daily life ----
  function go(p, b, act, until, speed = WALK) {
    if (p.fly && S.t < p.t1) { wake(p, p.t1); return; } // nobody leaves a plane mid-air
    p.fly = 0;
    if (bld(p.city, b).hp <= 0) { b = 0; if (act !== 'sleep') act = 'shelter'; }
    if (b === p.b && S.t >= p.t1) { p.act = act; wake(p, Math.max(until, S.t + 10)); return; }
    const a = pos(p); p.fx = a.x; p.fy = a.y; p.fly = 0; p.b = b; p.act = act; p.t0 = S.t;
    p.t1 = S.t + Math.max(1, Math.ceil(route(p) / speed));
    wake(p, Math.max(until, p.t1 + 10));
  }
  function decide(p) {
    const a = age(p), c = p.city, city = S.cities[c], lt = localMin(c), m = lt % DAY, h = m / 60, id = p.id;
    if (p.act === 'heal' && S.t >= p.t1) p.health = Math.min(100, p.health + 22);
    if (p.health < 40 || (p.act === 'heal' && p.health < 70)) return go(p, city.hospital, 'heal', S.t + 180);
    const wake = 5.5 + (id % 5) * 0.4, bed = (a < 16 ? 20 : 21.5) + (id % 7) * 0.3;
    if (h >= bed || h < wake) return go(p, p.home, 'sleep', S.t + Math.round((wake * 60 - m + DAY) % DAY));
    if (p.sick) return go(p, p.home, 'sick', S.t + 240);
    if (a < 5) return go(p, p.home, 'play', S.t + 180);
    if (city.fest > S.t) return go(p, R() < 0.5 ? 0 : pick(city.parks), 'party', S.t + 90);
    const weekday = Math.floor(lt / DAY) % 7 < 5;
    if (weekday && h >= 7.7 && h < 16.5 && (a < 18 || (p.job >= 0 && a < 68))) {
      if (a >= 18 && h >= 12 && h < 13 && p.act === 'work' && id % 2) return go(p, pick(city.cafes), 'eat', S.t + 45);
      return go(p, p.work, 'work', S.t + (h < 12 ? 12 * 60 + id % 25 : 16.5 * 60 + id % 50) - m);
    }
    const until = S.t + ri(50, 150), r = R();
    if (city.fear > 55 && !p.traits.includes('brave')) return go(p, p.home, 'hide', until);
    const friend = p.friends.length ? P(pick(p.friends)) : null;
    if (r < 0.22) return go(p, pick(city.parks), 'stroll', until);
    if (r < 0.38 && p.money > 20) { p.money -= 8; return go(p, pick(city.cafes), 'eat', until); }
    if (r < 0.52 && p.money > 40) { p.money -= 15; return go(p, pick(city.shops), 'shop', until); }
    if (r < 0.66 && friend && !friend.dead && friend.city === c) return go(p, friend.home, 'visit', until);
    if (r < 0.74) return go(p, 0, 'stroll', until);
    go(p, p.home, 'relax', until);
  }
  function status(p) {
    if (p.dead) return p.dead.stair ? 'Fell on the Stair' : 'Died of ' + p.dead.cause;
    if (p.away) return 'Called to the Stair';
    if (S.t < p.t1) {
      if (p.fly) return 'Flying to ' + CITIES[p.city].name;
      if (p.act === 'flee') return 'Running for safety';
      return 'Walking to ' + (p.b === p.home ? 'home' : 'the ' + PLACE[bld(p.city, p.b).k]).replace(/^home$/, 'their home');
    }
    const at = bld(p.city, p.b).k;
    return { sleep: at === 'home' ? 'Asleep at home' : 'Sleeping rough at Hero Plaza', heal: 'Recovering in hospital', sick: 'Sick in bed', play: 'Playing at home',
      party: 'Dancing at the festival', eat: 'Eating at the café', shop: 'Browsing the market', visit: 'Visiting a friend', stroll: at === 'park' ? 'Strolling in the park' : 'Hanging out at Hero Plaza',
      relax: 'Relaxing at home', hide: 'Staying indoors, scared', flee: 'Hiding until it is safe', shelter: 'Sheltering at Hero Plaza',
      work: age(p) < 18 ? 'In class' : 'Working as a ' + jobName(p).toLowerCase() }[p.act] || 'Settling in';
  }

  // ---- relationships: adults only, never relatives, enforced here for every caller ----
  function kin(p) { const s = new Set([p.id]); for (const q of p.parents) { s.add(q); for (const g of P(q).parents) s.add(g); } return s; }
  function related(a, b) { const k = kin(a); for (const x of kin(b)) if (k.has(x)) return true; return false; }
  function canPair(a, b) {
    return a.id !== b.id && !a.dead && !b.dead && !a.away && !b.away && a.partner == null && b.partner == null && a.city === b.city &&
      age(a) >= 18 && age(b) >= 18 && Math.abs(a.born - b.born) <= 12 * YEAR &&
      a.likes.includes(b.sex) && b.likes.includes(a.sex) && !related(a, b);
  }
  function pair(a, b) {
    if (!canPair(a, b)) return false;
    a.partner = b.id; b.partner = a.id; a.married = b.married = false; a.since = b.since = S.t;
    mood(a, 15); mood(b, 15); note(a, 'Started dating ' + b.name + '.'); note(b, 'Started dating ' + a.name + '.'); return true;
  }
  function split(a, b) {
    a.partner = b.partner = null; a.married = b.married = false; mood(a, -25); mood(b, -25);
    note(a, 'Broke up with ' + b.name + '.'); note(b, 'Broke up with ' + a.name + '.');
  }
  function befriend(a, b) { a.friends.push(b.id); b.friends.push(a.id); }
  function meet(a, b) {
    if (a.sick && !b.sick && S.t > b.immune && R() < 0.12) infect(b); else if (b.sick && !a.sick && S.t > a.immune && R() < 0.12) infect(a);
    if (a.friends.includes(b.id)) {
      mood(a, 1.5); mood(b, 1.5);
      if (R() < 0.03) { note(a, 'Had a long talk with ' + b.name + '.'); note(b, 'Had a long talk with ' + a.name + '.'); }
      else if (R() < 0.002) { a.friends = a.friends.filter(i => i !== b.id); b.friends = b.friends.filter(i => i !== a.id); mood(a, -8); mood(b, -8); note(a, 'Fell out with ' + b.name + '.'); note(b, 'Fell out with ' + a.name + '.'); }
      return;
    }
    const x = age(a), y = age(b), peers = x >= 18 ? y >= 18 : y < 18 && Math.abs(x - y) <= 4;
    if (peers && a.friends.length < 6 && b.friends.length < 6 && a.partner !== b.id && R() < 0.03) {
      befriend(a, b); mood(a, 4); mood(b, 4); note(a, 'Made friends with ' + b.name + '.'); note(b, 'Made friends with ' + a.name + '.');
    } else if (R() < 0.02 && canPair(a, b)) pair(a, b);
    else if (R() < 0.01 && (a.traits.includes('grumpy') || b.traits.includes('grumpy'))) { mood(a, -5); mood(b, -5); note(a, 'Argued with ' + b.name + '.'); note(b, 'Argued with ' + a.name + '.'); }
  }
  function social() {
    const at = new Map();
    for (const p of living) {
      if (p.dead || p.away || S.t < p.t1 || p.act === 'sleep' || p.act === 'heal') continue;
      const k = p.city * 1000 + p.b, l = at.get(k); if (l) l.push(p); else at.set(k, [p]);
    }
    for (const l of at.values()) for (let n = Math.min(6, l.length >> 1); n > 0; n--) { const a = pick(l), b = pick(l); if (a !== b) meet(a, b); }
  }
  function infect(p) { p.sick = S.t + ri(2, 4) * DAY; note(p, 'Caught the plague.'); }

  // ---- life events ----
  function setJob(p, j) { p.job = j; p.work = j >= 0 ? pick(ofKind(p.city, JOBS[j][1])) : p.home; }
  function moveHome(p, city) { // takes partner and minor children along
    const group = [p]; if (p.partner != null && !P(p.partner).away && P(p.partner).home === p.home && P(p.partner).city === p.city) group.push(P(p.partner));
    for (const q of [...group]) for (const k of q.kids) { const c = P(k); if (!c.dead && !c.away && age(c) < 18 && c.city === p.city && !group.includes(c)) group.push(c); }
    const home = pick(ofKind(city, 'home')), from = CITIES[p.city].name;
    for (const q of group) {
      const a = pos(q), fx = a.x, fy = a.y;
      q.fx = fx; q.fy = fy; q.city = city; q.home = home; q.b = home; q.fly = 1; q.act = 'relax'; q.t0 = S.t;
      q.t1 = S.t + 120 + Math.round(Math.hypot(CITIES[city].x - fx, CITIES[city].y - fy) / 6); wake(q, q.t1 + 30);
      if (age(q) < 18) q.work = pick(ofKind(city, 'school')); else setJob(q, q.job);
      note(q, 'Moved from ' + from + ' to ' + CITIES[city].name + '.');
    }
  }
  const kinOf = p => [...(p.partner != null ? [[p.partner, p.married ? 'spouse' : 'partner', 45]] : []),
    ...p.kids.map(k => [k, 'parent', 35]), ...p.parents.map(k => [k, 'child', 50]), ...p.friends.map(k => [k, 'friend', 15])];
  function tell(p, mul, line) { for (const [id, rel, w] of kinOf(p)) if (onEarth(id)) { mood(P(id), w * mul); note(P(id), line(rel)); } }
  function takeIn(c) { // children left with no parent on Earth are taken in by an adult in the same city
    if (c.dead || c.away || age(c) >= 18 || c.parents.some(onEarth)) return;
    for (let i = 0; i < 400; i++) { const g = P(ri(0, S.people.length - 1)); if (!g.dead && !g.away && g.city === c.city && age(g) >= 25 && age(g) < 65) { c.home = g.home; note(c, 'Was taken in by ' + g.name + '.'); note(g, 'Took in ' + c.name + '.'); break; } }
  }
  // the dead keep only what is still read, so long saves stop growing
  const KEEP = new Set('id name last sex born city job skin look dead parents kids spouse log'.split(' '));
  function trim(p) {
    if (p.home === undefined) return;
    for (const k in p) if (!KEEP.has(k)) delete p[k];
    p.friends = []; p.partner = null; p.married = false; p.log.length = Math.min(p.log.length, 4);
  }
  function die(p, cause, stair = false) {
    if (p.dead || (p.away && !stair)) return;
    const a = pos(p), x = a.x, y = a.y; if (!stair) effect('soul', x, y);
    p.dead = { t: S.t, cause, x, y }; if (stair) p.dead.stair = 1; p.away = 0; due[p.id] = Infinity; S.stats.deaths++;
    note(p, stair ? 'Fell on the Stair.' : 'Died of ' + cause + ' at ' + Math.floor(age(p)) + '.');
    tell(p, -1, rel => stair ? 'Felt it before anyone said: their ' + rel + ', ' + p.name + ', fell on the Stair and is not coming back.' : 'Lost their ' + rel + ', ' + p.name + ', to ' + cause + '.');
    if (p.partner != null) { p.spouse = p.partner; P(p.partner).partner = null; P(p.partner).married = false; p.partner = null; }
    for (const k of p.kids) takeIn(P(k));
    trim(p);
  }
  function leave(pid) {
    const p = P(pid); if (!p || p.dead || p.away) return false;
    for (const b of S.battles) { b.f = b.f.filter(f => f.pid !== pid); b.hits = b.hits.filter(h => h[0] !== 'p' + pid && h[1] !== 'p' + pid); }
    p.away = 1; p.left = S.t; p.fly = 0; p.act = 'away'; p.t0 = p.t1 = S.t; due[pid] = Infinity;
    note(p, 'Was Called to the Stair.');
    tell(p, -0.5, rel => 'Watched the light take their ' + rel + ', ' + p.name + ', up to the Stair.');
    for (const k of p.kids) takeIn(P(k));
    return true;
  }
  function comeHome(pid, unwilling) {
    const p = P(pid); if (!p || p.dead || !p.away) return false;
    p.away = 0; p.sick = 0;
    if (p.partner != null && !P(p.partner).away) { p.city = P(p.partner).city; p.home = P(p.partner).home; } // the family may have moved
    if (age(p) < 18) p.work = pick(ofKind(p.city, 'school')); else setJob(p, age(p) < 68 ? p.job : -1);
    p.b = p.home; p.act = 'relax'; p.fx = spotX(p.city, p.b, p.id); p.fy = spotY(p.city, p.b, p.id); p.t0 = p.t1 = S.t; wake(p, S.t + 30);
    for (const k of p.kids) { const c = P(k); if (!c.dead && !c.away && c.city === p.city && age(c) < 18) c.home = p.home; }
    mood(p, unwilling ? -15 : 20); note(p, unwilling ? 'Was sent home from the Stair. Had asked to stay.' : 'Came home from the Stair.');
    tell(p, 0.6, rel => 'Their ' + rel + ', ' + p.name + ', came home from the Stair.');
    return true;
  }
  // a couple with one of them on the Stair: the daily checks skip them, so Life asks for these
  const expecting = pid => { const p = P(pid), q = p.partner != null && P(p.partner); return !!q && onEarth(q.id) && p.married && p.kids.length < 4 && Math.max(age(p), age(q)) < 43 && Math.min(age(p), age(q)) >= 20; };
  function newborn(pid) { const p = P(pid), q = p?.partner != null ? P(p.partner) : null; return q && onEarth(q.id) ? birth(q, p) : null; }
  function part(pid) { const p = P(pid), q = p?.partner != null ? P(p.partner) : null; if (!q || q.dead) return false; split(p, q); return true; }
  function fallen(pid, how) { const p = P(pid); if (!p || p.dead) return false; die(p, how || 'the Stair', true); return true; }
  function candidates() { // a random living adult the Call may take
    for (let i = 0; i < 5000; i++) { const p = P(ri(0, S.people.length - 1)); if (!p.dead && !p.away && age(p) >= 18 && age(p) < 56) return p; }
    return null;
  }
  function hurt(p, amount, cause) {
    p.health -= amount;
    if (p.health <= 0) die(p, cause); else { mood(p, -12); note(p, 'Was hurt by ' + cause + '.'); }
  }
  function person(first, last, sex, born, city, home, pool) {
    const p = { id: S.people.length, name: first + ' ' + last, last, sex, likes: R() < 0.9 ? (sex === 'f' ? 'm' : 'f') : R() < 0.5 ? sex : 'fm', born, city, home, job: -1, work: home,
      traits: [], skin: ri(...SKIN[pool]), look: ri(0, 999), mood: ri(45, 80), health: ri(80, 100), money: 0, partner: null, married: false, since: 0, parents: [], kids: [], friends: [],
      fx: 0, fy: 0, t0: 0, t1: 0, fly: 0, b: home, act: 'sleep', until: 0, sick: 0, immune: 0, power: 0, talked: -999, log: [], dead: null };
    const a = pick(TRAITS); let b = pick(TRAITS); while (b === a || (a + b).match(/cheerfulgrumpy|grumpycheerful|braveanxious|anxiousbrave|shychatty|chattyshy/)) b = pick(TRAITS);
    p.traits = [a, b]; S.people.push(p); due.push(0); return p;
  }
  const firstName = (pool, sex) => pick(NAMES[pool][sex === 'f' ? 0 : 1]);
  function birth(a, b) {
    const pool = CITIES[a.city].pool, sex = R() < 0.5 ? 'f' : 'm', c = person(firstName(pool, sex), a.last, sex, S.t, a.city, a.home, pool);
    c.skin = R() < 0.5 ? a.skin : b.skin; c.parents = [a.id, b.id]; a.kids.push(c.id); b.kids.push(c.id); c.health = 100;
    c.log.push([S.t, 'Was born in ' + CITIES[a.city].name + '.']);
    mood(a, 20); mood(b, 20); note(a, 'Welcomed a baby, ' + c.name + '.'); note(b, 'Welcomed a baby, ' + c.name + '.'); S.stats.births++; S.alive++; living.push(c); return c;
  }
  function daily(p) {
    const a = age(p), had = a - DAY / YEAR, passed = y => had < y && a >= y;
    if (passed(5)) { p.work = pick(ofKind(p.city, 'school')); note(p, 'Started school.'); }
    if (passed(18)) { setJob(p, ri(0, JOBS.length - 1)); note(p, 'Left school and became a ' + jobName(p).toLowerCase() + '.'); }
    if (passed(68)) { note(p, 'Retired.'); p.job = -1; p.work = p.home; }
    if (a >= 18) {
      p.money = Math.round(Math.max(0, p.money + (p.job >= 0 ? JOBS[p.job][2] : 30) - 42));
      if (passed(24) && p.partner == null) { p.home = pick(ofKind(p.city, 'home')); note(p, 'Moved into a place of their own.'); }
      if (p.job < 0 && a < 68 && R() < 0.3) { setJob(p, ri(0, JOBS.length - 1)); mood(p, 10); note(p, 'Found work as a ' + jobName(p).toLowerCase() + '.'); }
      else if (p.job >= 0 && R() < 0.004) { note(p, 'Lost the job as a ' + jobName(p).toLowerCase() + '.'); setJob(p, -1); mood(p, -20); }
      if (R() < 0.0006) moveHome(p, (p.city + ri(1, CITIES.length - 1)) % CITIES.length);
    }
    if (p.partner != null && p.id < p.partner && !P(p.partner).away) {
      const q = P(p.partner);
      if (!p.married && S.t - p.since > 3 * DAY && p.city === q.city && R() < 0.12) {
        p.married = q.married = true; q.home = p.home; mood(p, 25); mood(q, 25); S.stats.weddings++; note(p, 'Married ' + q.name + '.'); note(q, 'Married ' + p.name + '.');
        for (const k of q.kids) if (alive(k) && age(P(k)) < 18) P(k).home = p.home;
      } else if (R() < (p.mood < 25 ? 0.02 : 0.0012)) split(p, q);
      // births rise when the planet is under 10,000 and fall when over, so the population holds steady
      else if (p.married && p.kids.length < 4 && Math.max(a, age(q)) < 43 && Math.min(a, age(q)) >= 20 && p.city === q.city && R() < 0.02 * Math.pow(POP / S.alive, 6)) birth(p, q);
    }
    const base = 58 + (p.traits.includes('cheerful') ? 14 : 0) - (p.traits.includes('grumpy') ? 12 : 0) - S.cities[p.city].fear * 0.3 - (a >= 18 && p.money < 50 ? 10 : 0);
    p.mood += (base - p.mood) * 0.25; p.health = Math.min(100, p.health + 5);
    if (p.sick) { if (S.t >= p.sick) { p.sick = 0; p.immune = S.t + 60 * DAY; note(p, 'Got over the plague.'); } else { p.health -= 8 + a * 0.2; if (p.health <= 0) return die(p, 'plague'); } }
    if (R() < 0.00003 * Math.exp(0.1 * a) * DAY / YEAR) die(p, a > 60 ? 'old age' : pick(['a sudden illness', 'an accident']));
  }

  // ---- heroes and villains ----
  const lvlUp = l => 1 + 0.12 * (l - 1);
  const power = key => { const c = CHAR[key], l = S.roster[key] ? S.roster[key].lvl : 1; return { pow: BASE[c.rar][0] * lvlUp(l), hp: BASE[c.rar][1] * lvlUp(l) }; };
  function roll() {
    S.pity.epic++; S.pity.mythic++;
    let r, x = R();
    if (S.pity.mythic >= PITY_MYTHIC) r = 3;
    else if (S.pity.epic >= PITY_EPIC) r = x < ODDS[3] / (ODDS[2] + ODDS[3]) ? 3 : 2;
    else r = x < ODDS[3] ? 3 : x < ODDS[3] + ODDS[2] ? 2 : x < ODDS[3] + ODDS[2] + ODDS[1] ? 1 : 0;
    if (r >= 2) S.pity.epic = 0; if (r === 3) S.pity.mythic = 0;
    return pick(CHARS.filter(c => c.rar === r));
  }
  function pull(n) {
    if (S.dust < n * COST) return null;
    S.dust -= n * COST; S.pulls += n;
    const got = []; for (let i = 0; i < n; i++) got.push(roll());
    if (n >= 10 && got.every(c => c.side === got[0].side)) { const last = got[n - 1]; got[n - 1] = pick(CHARS.filter(c => c.rar === last.rar && c.side !== last.side)); }
    for (const c of got) M()?.emit?.('legend', { key: c.key });
    return got.map(c => {
      const r = S.roster[c.key];
      if (r) { r.lvl++; return { key: c.key, fresh: false, lvl: r.lvl }; }
      S.roster[c.key] = { lvl: 1, st: 'ready', city: 0, fx: 0, fy: 0, x: 0, y: 0, t0: 0, t1: 0, hp: 0, next: 0, until: 0, battle: 0, wins: 0, losses: 0, did: '' };
      return { key: c.key, fresh: true, lvl: 1 };
    });
  }
  function charPos(r, t = S.t) { const k = r.t1 > r.t0 ? clamp((t - r.t0) / (r.t1 - r.t0), 0, 1) : 1; return { x: r.fx + (r.x - r.fx) * k, y: r.fy + (r.y - r.fy) * k }; }
  function charTo(r, x, y, speed) { const a = charPos(r); r.fx = a.x; r.fy = a.y; r.x = x; r.y = y; r.t0 = S.t; r.t1 = S.t + Math.max(1, Math.ceil(Math.hypot(x - a.x, y - a.y) / speed)); }
  const cityPoint = c => ({ x: ox(c) + ri(3, GRID - 4) * CELL + 3.85, y: oy(c) + ri(3, GRID - 4) * CELL + 3.85 });
  function bench(key) { // a Legend is on Earth or in the Stair party, never both
    const g = S.g; if (g?.party) g.party = g.party.filter(id => !(g.champs?.[id]?.kind === 'legend' && g.champs[id].key === key));
  }
  const abed = key => Object.values(S.g?.champs || {}).find(c => c.key === key && (c.busy === 'bed' || c.busy === 'arena'))?.busy || ''; // what keeps them in the Sanctum: sick in the infirmary, or in the arena
  function deploy(key, city) {
    const r = S.roster[key], c = CHAR[key]; if (!r || r.st === 'out' || r.battle || abed(key)) return false;
    if (r.st === 'ready') { const p = cityPoint(city); Object.assign(r, { st: 'earth', city, fx: p.x, fy: p.y - 12, x: p.x, y: p.y, t0: S.t, t1: S.t + 2, hp: power(key).hp }); }
    else if (r.city !== city) { r.city = city; const p = cityPoint(city); charTo(r, p.x, p.y, HERO_FLY); }
    bench(key); r.next = S.t + ri(60, 240); r.did = c.side === 'h' ? 'On patrol' : 'Lurking';
    news(c.name + (c.side === 'h' ? ' is now watching over ' : ' has been seen in ') + CITIES[city].name + '.', city, { c: key }); return true;
  }
  function recall(key) { const r = S.roster[key]; if (!r || r.st !== 'earth' || r.battle) return false; r.st = 'ready'; return true; }
  function someone(city, test) { for (let i = 0; i < 300; i++) { const p = P(ri(0, S.people.length - 1)); if (!p.dead && !p.away && p.city === city && !p.fly && test(p)) return p; } return null; }
  function charLife() {
    for (const key in S.roster) {
      const r = S.roster[key], c = CHAR[key];
      if (r.st === 'out') { if (S.t >= r.until) { r.st = 'ready'; news(c.name + (c.side === 'h' ? ' has recovered' : ' is out of custody') + ' and can be sent to Earth again.', null, { c: key }); } continue; }
      if (r.st !== 'earth' || r.battle || S.t < r.t1) continue;
      const fight = S.battles.find(b => b.city === r.city);
      if (c.side === 'h' && fight) { join(fight, key); continue; }
      if (c.side === 'v' && S.t >= r.next && !fight) { startBattle(r.city, [key]); continue; }
      if (S.t % 60 !== key.charCodeAt(0) % 60) continue;
      r.hp = Math.min(power(key).hp, r.hp + power(key).hp * 0.06);
      const p = R() < 0.4 ? someone(r.city, q => S.t >= q.t1 && q.act !== 'sleep') : null;
      if (!p) { const q = cityPoint(r.city); charTo(r, q.x, q.y, 1.5); r.did = c.side === 'h' ? 'On patrol' : 'Lurking'; continue; }
      const a = pos(p), x = a.x, y = a.y; charTo(r, x + 1, y, 3);
      if (c.side === 'h') {
        const d = pick(['helped carry the shopping of', 'fixed the front door of', 'stopped a thief who was robbing', 'signed an autograph for', 'found the lost keys of', 'shared lunch with']);
        r.did = 'Just ' + d + ' ' + p.name; mood(p, 12); note(p, c.name + ' ' + d + ' them.'); S.cities[r.city].fear = Math.max(0, S.cities[r.city].fear - 1);
      } else {
        const loss = Math.min(p.money, ri(20, 120)); p.money -= loss; r.did = 'Just threatened ' + p.name; mood(p, -12);
        note(p, 'Was threatened by ' + c.name + (loss ? ' and lost $' + loss + '.' : '.')); S.cities[r.city].fear = Math.min(100, S.cities[r.city].fear + 1);
      }
    }
  }

  // ---- battles ----
  function startBattle(city, keys, staged = false) {
    if (S.battles.some(b => b.city === city)) return null;
    const p = cityPoint(city), b = { id: ++S.seq, city, x: p.x, y: p.y, t0: S.t, staged, fought: false, f: [], hits: [], log: [], hurt: 0, killed: 0, end: null };
    S.battles.push(b); keys.forEach(k => join(b, k));
    for (const q of S.people) if (q.power && !q.dead && !q.away && q.city === city && !q.fly && q.health > 45 && b.f.length < 10) join(b, 'p' + q.id);
    S.cities[city].fear = Math.min(100, S.cities[city].fear + 15);
    scare(city, b.x, b.y, 16);
    const v = b.f.filter(f => f.side === 'v').map(f => f.name).join(' and ');
    news(v + ' attacked ' + CITIES[city].name + '.', city, { b: b.id }); say(b, v + ' attacked!'); return b;
  }
  function stage(city, keys) { // player-made fight: at least one of each side, all free
    const sides = new Set(keys.map(k => CHAR[k].side));
    if (sides.size < 2 || S.battles.some(b => b.city === city) || keys.some(k => !S.roster[k] || S.roster[k].st === 'out' || S.roster[k].battle || abed(k))) return null;
    for (const k of keys) { bench(k); const r = S.roster[k], p = cityPoint(city); Object.assign(r, { hp: r.st === 'ready' ? power(k).hp : r.hp, st: 'earth', city, fx: p.x, fy: p.y, x: p.x, y: p.y, t0: S.t, t1: S.t }); }
    return startBattle(city, keys, true);
  }
  function breach(city = ri(0, CITIES.length - 1)) {
    if (S.battles.some(b => b.city === city)) return null;
    const pool = BEASTS.map(c => c.key), keys = []; for (let n = ri(2, 4); n > 0; n--) keys.push(pool.splice(ri(0, pool.length - 1), 1)[0]);
    news('A rift opened over ' + CITIES[city].name + '.', city, { city });
    const b = startBattle(city, keys); b.breach = true; return b;
  }
  function join(b, key) {
    const person = key[0] === 'p' && !CHAR[key] ? P(+key.slice(1)) : null, c = CHAR[key], side = person ? 'h' : c.side, r = S.roster[key];
    const st = person ? { pow: 9, hp: 150 } : c.beast ? c : power(key), an = R() * 6.28;
    const f = { key, pid: person ? person.id : null, name: person ? person.name : c.name, side, abil: person ? 'strike' : c.abil, move: person ? 'Lucky Punch' : c.move, pow: st.pow, max: st.hp, hp: !r ? st.hp : Math.max(r.hp, st.hp * 0.35), stun: 0,
      x: b.x + Math.cos(an) * 5, y: b.y + Math.sin(an) * 4, px: 0, py: 0 };
    f.px = f.x; f.py = f.y; b.f.push(f);
    if (person) { wake(person, S.t + 300); note(person, 'Ran toward the fight instead of away from it.'); } else if (r) { r.battle = b.id; r.did = 'Fighting'; }
    if (b.t0 !== S.t) say(b, f.name + ' joined the fight!');
  }
  function say(b, s) { b.log.unshift(s); if (b.log.length > 5) b.log.pop(); }
  function scare(city, x, y, rad) {
    for (const p of S.people) {
      if (p.dead || p.away || p.city !== city || p.fly || p.power || p.act === 'heal') continue;
      const a = pos(p); if (Math.hypot(a.x - x, a.y - y) > rad || R() < 0.25) continue; // some freeze
      let best = 0, far = -1; // run to the farthest of a few buildings
      for (let i = 0; i < 4; i++) { const k = ri(0, S.cities[city].b.length - 1), q = bld(city, k), d = Math.hypot(ox(city) + q.c * CELL - x, oy(city) + q.r * CELL - y); if (q.hp > 0 && d > far) { far = d; best = k; } }
      p.fly = 0; go(p, best, 'flee', S.t + ri(60, 110), WALK * 2); mood(p, -6);
    }
  }
  function battleStep(b) {
    b.hits = [];
    const up = s => b.f.filter(f => f.side === s && f.hp > 0);
    for (const f of b.f) { f.px = f.x; f.py = f.y; }
    if (up('h').length && up('v').length) {
      b.fought = true;
      for (const f of b.f) {
        if (f.hp <= 0) continue;
        if (f.stun) { f.stun = 0; continue; }
        const foes = up(f.side === 'h' ? 'v' : 'h'); if (!foes.length) break;
        const t = pick(foes), an = R() * 6.28;
        f.x = clamp(t.x + Math.cos(an) * 2.4, b.x - 9, b.x + 9); f.y = clamp(t.y + Math.sin(an) * 1.8, b.y - 7, b.y + 7);
        if (f.abil === 'mend' && R() < 0.4) {
          const ally = up(f.side).sort((m, n) => m.hp / m.max - n.hp / n.max)[0], h = f.pow * 1.8;
          if (ally.hp < ally.max) { ally.hp = Math.min(ally.max, ally.hp + h); b.hits.push([f.key, ally.key, 'heal', Math.round(h)]); if (R() < 0.3) say(b, f.name + ' used ' + f.move + ' on ' + (ally === f ? 'themself' : ally.name) + '.'); continue; }
        }
        for (const e of f.abil === 'storm' ? foes : [t]) {
          let d = f.pow * (0.7 + R() * 0.6), kind = f.abil === 'storm' ? 'storm' : 'hit';
          if (f.abil === 'storm' && foes.length > 1) d *= 0.65;
          if (f.abil === 'strike' && R() < 0.22) { d *= 2; kind = 'crit'; say(b, f.name + ' landed ' + f.move + ' on ' + e.name + '!'); }
          if (f.abil === 'stun' && R() < 0.2) { e.stun = 1; kind = 'stun'; say(b, f.name + ' stunned ' + e.name + ' with ' + f.move + '.'); }
          if (e.abil === 'guard') d *= 0.6;
          e.hp -= d; if (f.abil === 'drain') f.hp = Math.min(f.max, f.hp + d * 0.35);
          b.hits.push([f.key, e.key, kind, Math.round(d)]);
          if (e.hp <= 0) { e.hp = 0; say(b, f.name + ' knocked out ' + e.name + '!'); }
        }
      }
    } else for (const f of up('v')) { f.x = clamp(f.x + (R() - 0.5) * 6, b.x - 9, b.x + 9); f.y = clamp(f.y + (R() - 0.5) * 5, b.y - 7, b.y + 7); }
    if (up('v').length) {
      const shield = up('h').some(f => f.abil === 'guard') ? 0.4 : 1;
      if (R() < 0.3) { const near = S.cities[b.city].b.filter(q => q.hp > 0 && Math.hypot(ox(b.city) + q.c * CELL + 1.6 - b.x, oy(b.city) + q.r * CELL + 1.6 - b.y) < 10); if (near.length) { const q = pick(near); q.hp = Math.max(0, q.hp - ri(10, 35)); if (!q.hp) say(b, 'A ' + PLACE[q.k].toLowerCase() + ' collapsed.'); } }
      if (R() < 0.35 * shield) {
        const near = S.people.filter(q => { if (q.dead || q.away || q.city !== b.city || q.power) return false; const a = pos(q); return Math.hypot(a.x - b.x, a.y - b.y) < 11; });
        if (near.length) { const p = pick(near); hurt(p, ri(12, 45), pick(up('v')).name + "'s attack"); b.hurt++; if (p.dead) b.killed++; }
      }
      if ((S.t - b.t0) % 20 === 0) dispatch(b);
    }
    const H = up('h').length, V = up('v').length, dt = S.t - b.t0;
    if (!V) finish(b, 'h'); else if (!H && b.fought) finish(b, 'v'); else if (!H && dt >= 150) finish(b, 'escape'); else if (dt >= 240) finish(b, 'draw');
  }
  function dispatch(b) { // nearest free heroes fly in until they outnumber the villains by one
    const vill = b.f.filter(f => f.side === 'v' && f.hp > 0).length; let have = b.f.filter(f => f.side === 'h' && f.hp > 0).length;
    const free = Object.keys(S.roster).filter(k => { const r = S.roster[k]; return CHAR[k].side === 'h' && r.st === 'earth' && !r.battle && r.hp > power(k).hp * 0.4; });
    have += free.filter(k => S.roster[k].city === b.city).length;
    free.filter(k => S.roster[k].city !== b.city && !S.battles.some(q => q.city === S.roster[k].city)).map(k => { const a = charPos(S.roster[k]); return [k, Math.hypot(a.x - b.x, a.y - b.y)]; }).sort((m, n) => m[1] - n[1])
      .slice(0, Math.max(0, vill + 1 - have)).forEach(([k]) => { const r = S.roster[k]; r.city = b.city; r.did = 'Flying to ' + CITIES[b.city].name; charTo(r, b.x, b.y, HERO_FLY); });
  }
  function finish(b, res) {
    const city = S.cities[b.city], cn = CITIES[b.city].name, names = s => b.f.filter(f => f.side === s).map(f => f.name).join(' and ') || 'Nobody';
    let reward = b.fought ? 60 + Math.round(b.f.filter(f => f.pid == null && !CHAR[f.key].beast).reduce((n, f) => n + BASE[CHAR[f.key].rar][0], 0) * 2) : 0;
    // Earth time can be fast-forwarded, so stardust from battles is paid at most once per 10 real minutes
    let capped = false;
    if (S.g && reward) {
      const now = S.g.tick || 0, paid = S.g.dustPay;
      if (paid && now - paid.t < 600000) { reward = 0; capped = true; } else S.g.dustPay = { t: now };
    }
    S.dust += reward; b.end = { res, t: S.t, reward, capped };
    for (const f of b.f) {
      const won = res === f.side;
      if (f.pid != null) {
        const p = P(f.pid); if (p.dead) continue;
        if (f.hp <= 0) { p.health = Math.min(p.health, 20); note(p, 'Was knocked out in the battle of ' + cn + '.'); } else if (won) { mood(p, 30); note(p, 'Helped win the battle of ' + cn + '!'); }
        wake(p, S.t); continue;
      }
      if (CHAR[f.key].beast) continue;
      const r = S.roster[f.key]; r.battle = 0; r.hp = f.hp; r.fx = r.x = f.x; r.fy = r.y = f.y; r.t0 = r.t1 = S.t;
      if (won) r.wins++; else if (b.fought && res !== 'draw') r.losses++;
      if (f.hp <= 0) { r.st = 'out'; r.until = S.t + ri(2, 4) * DAY / 2; r.did = f.side === 'h' ? 'Recovering' : 'In custody'; }
      else if (f.side === 'v') { r.city = (b.city + ri(1, CITIES.length - 1)) % CITIES.length; const p = cityPoint(r.city); charTo(r, p.x, p.y, 8); r.next = S.t + ri(DAY, 2.5 * DAY); r.did = 'Slipping away to ' + CITIES[r.city].name; }
      else r.did = 'Catching their breath';
    }
    const text = res === 'h' ? names('h') + ' beat ' + names('v') + ' in ' + cn : res === 'v' ? names('v') + ' defeated ' + names('h') + ' in ' + cn : res === 'draw' ? 'The battle of ' + cn + ' ended in a stand-off' : names('v') + ' left ' + cn + ' after a rampage nobody stopped';
    city.fear = clamp(city.fear + (res === 'h' ? -25 : 20), 0, 100);
    city.last = { res, t: S.t, h: names('h'), v: names('v') };
    for (const p of S.people) if (!p.dead && !p.away && p.city === b.city) mood(p, res === 'h' ? 8 : -8);
    if (b.fought) S.stats.battles++;
    news(text + '. ' + b.hurt + ' hurt, ' + b.killed + ' killed' + (reward ? ', +' + reward + ' stardust.' : '.'), b.city, { city: b.city });
    S.battles = S.battles.filter(q => q !== b); S.lastBattle = b;
    if (b.breach) {
      const win = res === 'h';
      if (win) M()?.belief?.(b.city, 8); else city.fear = Math.min(100, city.fear + 15);
      M()?.emit?.('breach', { city: b.city, win });
    }
  }

  // ---- powers ----
  function interfere(id, act, arg) {
    const p = P(id), a = age(p); if (p.dead) return 'It is too late for that.';
    const f = p.name.split(' ')[0], c = p.city, done = msg => { miracle(act, c); M()?.emit?.('miracle', { act }); return msg; };
    if (p.away) return f + ' is on the Stair, out of reach from here.';
    if (poor(act)) return 'Not enough faith. That takes ' + price(act) + '.';
    if (act === 'heal') { p.health = 100; p.sick = 0; mood(p, 10); note(p, 'Felt a sudden warmth and was completely healed.'); if (p.act === 'heal' || p.act === 'sick') decide(p); return done(f + ' is in perfect health.'); }
    if (act === 'gift') { p.money += 500; mood(p, 12); note(p, 'Found $500 with no name on it.'); return done(f + ' found $500 on the ground.'); }
    if (act === 'job') { if (a < 18 || a >= 68) return f + ' is not of working age.'; setJob(p, +arg); mood(p, 5); note(p, 'Changed career and became a ' + jobName(p).toLowerCase() + '.'); wake(p, S.t); return done(f + ' is now a ' + jobName(p).toLowerCase() + '.'); }
    if (act === 'match') {
      if (a < 18) return 'Only adults can be matched.';
      if (p.partner != null) return f + ' is already with ' + P(p.partner).name + '.';
      const fits = S.people.filter(q => canPair(p, q)); if (!fits.length) return 'Nobody suitable lives in ' + CITIES[p.city].name + ' right now.';
      const q = pick(fits); pair(p, q); return done(f + ' and ' + q.name + ' just met, and it is going well.');
    }
    if (act === 'move') { if (+arg === p.city) return f + ' already lives there.'; if (a < 18) return 'Children move with their parents. Move a parent instead.'; moveHome(p, +arg); return done(f + ' is flying to ' + CITIES[+arg].name + '.'); }
    if (act === 'power') { if (a < 18) return 'Only adults can take on powers.'; if (p.power) return f + ' already has powers.'; p.power = 1; mood(p, 20); note(p, 'Woke up with super strength.'); news(p.name + ' of ' + CITIES[p.city].name + ' now has powers.', p.city, { p: id }); return done(f + ' has powers and will join any battle in ' + CITIES[p.city].name + '.'); }
    if (act === 'smite') { const q = pos(p); effect('bolt', q.x, q.y); hurt(p, ri(45, 75), 'a bolt of lightning'); if (p.dead) return done(f + ' did not survive the lightning.'); decide(p); return done(f + ' survived, badly hurt, and is heading to hospital.'); }
  }
  function event(kind, city) {
    if (poor(kind)) return false;
    miracle(kind, city); M()?.emit?.('event', { kind, city });
    const c = S.cities[city], cn = CITIES[city].name, here = S.people.filter(p => !p.dead && !p.away && p.city === city && !p.fly);
    if (kind === 'festival') { c.fest = S.t + 300; c.fear = Math.max(0, c.fear - 20); for (const p of here) if (p.act !== 'sleep' && p.act !== 'heal' && age(p) >= 5) { mood(p, 14); note(p, 'Went to the ' + cn + ' festival.'); decide(p); } news('A festival has started in ' + cn + '.', city, { city }); }
    if (kind === 'plague') { let n = 0; for (const p of here) if (!p.sick && S.t > p.immune && R() < 0.15) { infect(p); n++; } news('A plague broke out in ' + cn + '. ' + n + ' people are sick.', city, { city }); }
    if (kind === 'meteor') {
      const m = cityPoint(city); effect('meteor', m.x, m.y); let n = 0, k = 0; c.fear = Math.min(100, c.fear + 35);
      for (const b of c.b) { const d = Math.hypot(ox(city) + b.c * CELL + 1.6 - m.x, oy(city) + b.r * CELL + 1.6 - m.y); if (d < 9) b.hp = Math.max(0, b.hp - Math.round(130 - d * 11)); }
      for (const p of here) { const a = pos(p), d = Math.hypot(a.x - m.x, a.y - m.y); if (d < 9) { n++; hurt(p, ri(20, 60) + (9 - d) * 6, 'a meteor strike'); if (p.dead) k++; } }
      scare(city, m.x, m.y, 25); news('A meteor hit ' + cn + '. ' + n + ' hurt, ' + k + ' killed.', city, { city }); return m;
    }
  }
  function talk(id, topic) {
    const p = P(id); if (p.dead || p.away) return '…';
    const a = age(p), city = S.cities[p.city], cn = CITIES[p.city].name, has = t => p.traits.includes(t), f = i => P(i).name.split(' ')[0];
    if (a < 4) return pick(['Ba!', 'Dada. No. Mine.', 'Moon!']);
    if (p.act === 'sleep' && S.t >= p.t1) return pick(['Mmf… is it morning?', 'I was asleep. Can this wait?', 'Zzz… five more minutes.']);
    if (p.act === 'flee') return 'Not now! Run!';
    let s = '';
    if (topic === 'day') s = (p.health < 40 ? 'I am in bad shape, honestly. ' : '') + (p.mood > 75 ? 'Really good. ' : p.mood > 50 ? 'Not bad. ' : p.mood > 28 ? 'I have had better days. ' : 'Awful, if you want the truth. ') +
      (S.t < p.t1 ? 'I am on my way ' + (p.b === p.home ? 'home' : 'to the ' + PLACE[bld(p.city, p.b).k]) + '.' : { work: a < 18 ? 'We have a test and I did not study.' : pick(['Work is work.', 'Being a ' + jobName(p).toLowerCase() + ' keeps me busy.']), eat: 'The food here is worth the queue.', shop: 'I came for one thing and forgot what.', party: 'This is the best night in years!', heal: 'The nurses are kind, at least.', visit: 'I am just catching up with a friend.', stroll: 'I needed the air.' }[p.act] || 'I am taking it slowly.') + (a >= 18 && p.money < 50 ? ' Money is very tight.' : '');
    if (topic === 'news') s = p.log.length ? pick(['Well, this happened: ', 'You will want to hear this: ', 'Let me think. ']) + p.log.slice(0, 2).map(l => '“' + l[1].replace(/\bthem\b/, 'me') + '”').join(' and before that, ') : 'Nothing ever happens to me.';
    if (topic === 'family') { const k = p.kids.filter(alive), par = p.parents.filter(alive); s = (p.partner != null ? (p.married ? 'I am married to ' : 'I am seeing ') + f(p.partner) + '. ' : a >= 18 ? 'I am single at the moment. ' : '') + (k.length ? 'My children are ' + k.map(f).join(', ') + '. ' : '') + (par.length ? 'My parents, ' + par.map(f).join(' and ') + ', are still around. ' : '') + (p.friends.filter(alive).length ? 'And I would trust ' + f(p.friends.filter(alive)[0]) + ' with anything.' : 'I could use a friend, to be honest.'); }
    if (topic === 'heroes') s = p.power ? 'Me? I just want to look after ' + cn + '. I am still learning how hard I can hit.' : city.last ? (city.last.res === 'h' ? 'Did you see ' + city.last.h + ' stop ' + city.last.v + '? I was cheering!' : 'We needed help against ' + city.last.v + ' and it was not enough.') + (city.fear > 40 ? ' I still do not feel safe.' : '') : has('brave') ? 'No heroes in ' + cn + ' yet. Maybe I should do it myself.' : 'I have only seen them on the news. I hope it stays that way.';
    if (topic === 'cheer') { if (S.t - p.talked < 120) s = 'You already said that. But thank you.'; else { p.talked = S.t; mood(p, has('grumpy') ? 4 : 9); s = has('grumpy') ? 'Hmph. Fine. That was nice of you.' : 'I needed to hear that today. Thank you.'; note(p, 'A stranger said something kind.'); } }
    return s + (has('chatty') && topic !== 'cheer' ? ' Anyway, I could go on.' : '');
  }

  // ---- clock ----
  function step() {
    S.t++;
    const n = S.people.length;
    for (let i = S.t % DAY; i < n; i += DAY) if (!S.people[i].dead && !S.people[i].away) daily(S.people[i]); // one daily check each, spread over the day
    for (let i = S.t % 5; i < n; i += 5) if (due[i] <= S.t) decide(S.people[i]);
    if (S.t % 60 === 0) { index(); social(); }
    charLife();
    for (const b of [...S.battles]) battleStep(b);
    if (S.t % DAY === 0) {
      for (const c of S.cities) { c.fear = Math.max(0, c.fear * 0.85 - 1); for (const b of c.b) b.hp = Math.min(100, b.hp + 12); }
    }
    while (S.fx.length && S.t - S.fx[0].t > 30) S.fx.shift();
  }

  function create(seed) {
    due = [];
    S = { v: 1, rng: seed | 0, t: 100 * DAY + 420, people: [], cities: [], roster: {}, battles: [], lastBattle: null, news: [], follows: [], fx: [], seq: 0, dust: 300, pulls: 0, alive: POP,
      pity: { epic: 0, mythic: 0 }, stats: { births: 0, deaths: 0, weddings: 0, battles: 0 } };
    CITIES.forEach((C, ci) => {
      const cells = []; for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) cells.push({ c, r, d: Math.hypot(c - 6, r - 6) + (c === 6 && r === 6 ? -9 : R() * 3.5) });
      cells.sort((a, b) => a.d - b.d);
      const kinds = ['plaza', 'hospital', 'school', 'school', ...Array(6).fill('cafe'), ...Array(6).fill('shop'), ...Array(24).fill('work'), ...Array(3).fill('park')];
      const b = cells.map((q, i) => ({ k: kinds[i] || (R() < 0.04 ? 'park' : 'home'), c: q.c, r: q.r, hp: 100 }));
      const find = k => b.flatMap((q, i) => q.k === k ? [i] : []);
      S.cities.push({ b, hospital: 1, cafes: find('cafe'), shops: find('shop'), parks: find('park'), fear: 0, fest: 0, last: null });
      const homes = find('home'), want = Math.floor(POP / CITIES.length) + (ci < POP % CITIES.length ? 1 : 0), start = S.people.length;
      const room = () => want - (S.people.length - start), born = (lo, hi) => S.t - Math.round((lo + R() * (hi - lo)) * YEAR);
      while (room() > 0) {
        const pool = R() < 0.88 ? C.pool : pick(Object.keys(NAMES)), last = pick(NAMES[pool][2]), home = pick(homes), sex = R() < 0.5 ? 'f' : 'm';
        const a = person(firstName(pool, sex), last, sex, born(20, 82), ci, home, pool); let b2 = null;
        if (R() < 0.68 && room() > 0) {
          const s2 = a.likes === 'fm' ? 'f' : a.likes; b2 = person(firstName(pool, s2), last, s2, a.born + ri(-3, 3) * YEAR, ci, home, pool);
          if (age(b2) < 18) b2.born = a.born; if (!b2.likes.includes(a.sex)) b2.likes = a.sex;
          a.partner = b2.id; b2.partner = a.id; a.married = b2.married = true;
        }
        const top = Math.min(age(a), b2 ? age(b2) : 99);
        if (top > 22 && top < 58 && R() < (b2 ? 0.8 : 0.3)) for (let k = ri(1, 3); k > 0 && room() > 0; k--) {
          const hi = Math.min(top - 20, 21), lo = Math.max(0, Math.max(age(a), b2 ? age(b2) : 0) - 45); if (hi <= lo) break;
          const s = R() < 0.5 ? 'f' : 'm', c = person(firstName(pool, s), last, s, born(lo, hi), ci, home, pool);
          c.parents = b2 ? [a.id, b2.id] : [a.id]; a.kids.push(c.id); if (b2) b2.kids.push(c.id);
        }
      }
      const locals = S.people.slice(start);
      for (const p of locals) {
        const y = age(p); if (y >= 5 && y < 18) p.work = pick(find('school')); else if (y >= 18 && y < 68 && R() < 0.95) setJob(p, ri(0, JOBS.length - 1));
        p.money = y < 18 ? 0 : ri(50, 3000);
        for (let k = 0; k < 6 && p.friends.length < 3; k++) { const q = pick(locals); if (q !== p && q.friends.length < 5 && q.id !== p.partner && !p.friends.includes(q.id) && Math.abs(age(q) - y) < (y < 18 ? 4 : 15) && (y < 18) === (age(q) < 18) && !related(p, q)) befriend(p, q); }
      }
    });
    for (const p of S.people) { // arrive already in place, mid-routine
      decide(p); p.t0 = p.t1 = S.t; wake(p, Math.min(p.until, S.t + ri(1, 200)));
    }
    for (const p of S.people) p.log.push([S.t, 'Lives in ' + CITIES[p.city].name + '.']);
    news('Welcome. 10,000 people live here and none of them know about you yet.', null);
    index(); return S;
  }

  return { create, step, load: s => { S = s; for (const p of S.people) if (p.dead) trim(p); due = S.people.map(p => p.dead || p.away ? Infinity : p.until); index(); }, get S() { return S; }, pull, deploy, abed, expecting, newborn, part, recall, stage, interfere, event, talk, pos, charPos, status, rand: R, leave, comeHome, fallen, candidates, breach, BEASTS, age, jobName, related, canPair, localMin, power, die, someone,
    CITIES, CHARS, CHAR, JOBS, PLACE, RARITY, ODDS, ABILITY, PITY_EPIC, PITY_MYTHIC, COST, POP, DAY, YEAR, GRID, CELL, SIZE, ox, oy };
})();
globalThis.Sim = Sim;
if (typeof module !== 'undefined') module.exports = Sim;
