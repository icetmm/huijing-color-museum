/**
 * 完整二十四节气色历、非遗地理志、官方精选雅集色盘与 24 题听诗辨色题库
 */

export const FIVE_PRIMARY = [
  {
    category: '青',
    title: '青 · 东方木',
    hex: '#2b73af',
    samples: '天青、石青、石绿、秘色青'
  },
  {
    category: '赤',
    title: '赤 · 南方火',
    hex: '#c02c38',
    samples: '朱砂、胭脂、海棠红、敦煌陶土红'
  },
  {
    category: '黄',
    title: '黄 · 中央土',
    hex: '#d99b26',
    samples: '藤黄、雄黄、琥珀、苍黄'
  },
  {
    category: '白',
    title: '白 · 西方金',
    hex: '#d6ecf0',
    samples: '月白、茶白、缟、象牙白'
  },
  {
    category: '黑',
    title: '黑 · 北方水',
    hex: '#2f2f35',
    samples: '玄青、松烟墨、乌金、紫檀'
  }
]

// 完整二十四节气（每季 6 节气）
export const SOLAR_TERMS = {
  春: [
    {
      season: '春',
      name: '立春',
      dateRange: '2月3日 – 5日',
      poem: '东风解冻，柳梢初染鹅黄。',
      desc: '冰雪初融，嫩芽吐翠，早春以轻盈粉嫩的鹅黄与缥碧启幕。',
      colorIds: ['ehuang', 'piaobi', 'chabai']
    },
    {
      season: '春',
      name: '雨水',
      dateRange: '2月18日 – 20日',
      poem: '好雨知时节，当春乃发生。',
      desc: '春雨润物细无声，天青微润、鱼肚白与淡松花绿交织出江南烟雨。',
      colorIds: ['tianqing', 'yudubai', 'songhua']
    },
    {
      season: '春',
      name: '惊蛰',
      dateRange: '3月5日 – 7日',
      poem: '微雨众卉新，一雷惊蛰始。',
      desc: '桃始华、仓庚鸣，桃夭初绽与竹青新叶唤醒大地生机。',
      colorIds: ['taohong', 'zhuqing', 'xiangya']
    },
    {
      season: '春',
      name: '春分',
      dateRange: '3月20日 – 22日',
      poem: '碧玉妆成一树高，万条垂下绿丝绦。',
      desc: '昼夜平分、海棠含露，藕荷轻柔与缥碧杏黄共谱仲春清丽。',
      colorIds: ['fentao', 'piaobi', 'xinghuang']
    },
    {
      season: '春',
      name: '清明',
      dateRange: '4月4日 – 6日',
      poem: '雨过天青，新茶初焙泛清光。',
      desc: '细雨润物，远山含青，天青、石绿与月白勾勒清朗江南。',
      colorIds: ['tianqing', 'shilv', 'yuebai']
    },
    {
      season: '春',
      name: '谷雨',
      dateRange: '4月19日 – 21日',
      poem: '牡丹吐蕊，海棠带雨映春红。',
      desc: '暮春花信最盛，海棠红、胭脂与素缟相映成画。',
      colorIds: ['haitang', 'yanzhi', 'gao']
    }
  ],
  夏: [
    {
      season: '夏',
      name: '立夏',
      dateRange: '5月5日 – 7日',
      poem: '绿树阴浓夏日长，楼台倒影入池塘。',
      desc: '草木葳蕤，浓荫渐深，石绿、竹青与缥碧共织盎然生机。',
      colorIds: ['shilv', 'zhuqing', 'piaobi']
    },
    {
      season: '夏',
      name: '小满',
      dateRange: '5月20日 – 22日',
      poem: '夜莺啼绿柳，皓月醒长空。',
      desc: '麦粒初盈未熟，松花绿、鹅黄与茶白映出田野温润青黄。',
      colorIds: ['songhua', 'ehuang', 'chabai']
    },
    {
      season: '夏',
      name: '芒种',
      dateRange: '6月5日 – 7日',
      poem: '风吹麦浪藤黄暖，青梅煮酒正当时。',
      desc: '麦穗泛金、梅子初熟，藤黄、琥珀与松花绿交织丰饶意象。',
      colorIds: ['tenghuang', 'hupo', 'songhua']
    },
    {
      season: '夏',
      name: '夏至',
      dateRange: '6月21日 – 22日',
      poem: '日长篱落无人过，惟有蜻蜓蛱蝶飞。',
      desc: '白昼极长、石榴吐焰，石榴红、琉璃黄与秘色青热烈而明朗。',
      colorIds: ['shiliu', 'liuli', 'qingshui']
    },
    {
      season: '夏',
      name: '小暑',
      dateRange: '7月6日 – 8日',
      poem: '倏忽温风至，因循小暑来。',
      desc: '荷风送香、蝉鸣林深，苍绿、藕荷与景泰蓝带来一缕清凉。',
      colorIds: ['canglv', 'fentao', 'bilan']
    },
    {
      season: '夏',
      name: '大暑',
      dateRange: '7月22日 – 24日',
      poem: '接天莲叶无穷碧，映日荷花别样红。',
      desc: '盛夏炽热浓烈，朱砂、海棠红与石青碰撞出盛唐华彩。',
      colorIds: ['zhusha', 'haitang', 'shiqing']
    }
  ],
  秋: [
    {
      season: '秋',
      name: '立秋',
      dateRange: '8月7日 – 9日',
      poem: '云天收夏色，木叶动秋声。',
      desc: '凉风初至、梧桐微落，秋香、花青与鱼肚白渐入清旷秋意。',
      colorIds: ['qiuxiang', 'huaqing', 'yudubai']
    },
    {
      season: '秋',
      name: '处暑',
      dateRange: '8月22日 – 24日',
      poem: '离离暑云散，袅袅凉风起。',
      desc: '炎暑渐退、天高云淡，群青晴空与苍黄禾野铺展辽阔画卷。',
      colorIds: ['qunqing', 'canghuang', 'xiangya']
    },
    {
      season: '秋',
      name: '白露',
      dateRange: '9月7日 – 9日',
      poem: '露从今夜白，月是故乡明。',
      desc: '秋夜微凉，晨露凝霜，月白、黛蓝与霜色尽显澄明静气。',
      colorIds: ['yuebai', 'dailan', 'shuangse']
    },
    {
      season: '秋',
      name: '秋分',
      dateRange: '9月22日 – 24日',
      poem: '金风玉露一相逢，丹桂飘香琥珀浓。',
      desc: '丹桂飘香，枫叶初丹，雄黄、琥珀与秋香绘就温润秋色。',
      colorIds: ['xionghuang', 'hupo', 'qiuxiang']
    },
    {
      season: '秋',
      name: '寒露',
      dateRange: '10月8日 – 9日',
      poem: '空山新雨后，天气晚来秋。',
      desc: '菊有黄华、露气渐寒，赭石浅绛、明黄秋菊与青黛沉着清峻。',
      colorIds: ['zheshi', 'minghuang', 'daihei']
    },
    {
      season: '秋',
      name: '霜降',
      dateRange: '10月23日 – 24日',
      poem: '停车坐爱枫林晚，霜叶红于二月花。',
      desc: '霜染层林，红叶漫山，朱砂、绛紫与玄青沉郁厚重。',
      colorIds: ['zhusha', 'jiangzi', 'xuanqing']
    }
  ],
  冬: [
    {
      season: '冬',
      name: '立冬',
      dateRange: '11月7日 – 8日',
      poem: '寒夜客来茶当酒，玄青天幕映炉火。',
      desc: '万物收藏，围炉煮茶，玄青、茶白与茜色透出冬日暖意。',
      colorIds: ['xuanqing', 'chabai', 'qianse']
    },
    {
      season: '冬',
      name: '小雪',
      dateRange: '11月22日 – 23日',
      poem: '晚来天欲雪，能饮一杯无。',
      desc: '初雪轻霰、红泥小炉，霜色微冷配敦煌陶土红与紫檀暖木。',
      colorIds: ['shuangse', 'tuhong', 'zitan']
    },
    {
      season: '冬',
      name: '大雪',
      dateRange: '12月6日 – 8日',
      poem: '千山鸟飞绝，孤舟蓑笠翁。',
      desc: '琼枝玉树，水墨留白，月白、松烟墨与黛蓝宛若宋代寒江图。',
      colorIds: ['yuebai', 'songyan', 'dailan']
    },
    {
      season: '冬',
      name: '冬至',
      dateRange: '12月21日 – 23日',
      poem: '数九寒天梅初绽，乌金砚台墨香浓。',
      desc: '一阳初生，寒梅映雪，乌金、胭脂与象牙白静候春归。',
      colorIds: ['wujin', 'yanzhi', 'xiangya']
    },
    {
      season: '冬',
      name: '小寒',
      dateRange: '1月5日 – 7日',
      poem: '墙角数枝梅，凌寒独自开。',
      desc: '冰坚寒盛、暗香浮动，精白映雪、朱膘点梅、漆黑如夜。',
      colorIds: ['lianbai', 'zhubiao', 'qimo']
    },
    {
      season: '冬',
      name: '大寒',
      dateRange: '1月20日 – 21日',
      poem: '旧雪未及消，新雪又拥户。',
      desc: '岁末年味渐浓，朱砂年红、琉璃暖金与苍绿松柏辞旧迎新。',
      colorIds: ['zhusha', 'liuli', 'canglv']
    }
  ]
}

export const HERITAGE_SPOTS = [
  {
    id: 'dunhuang',
    name: '敦煌莫高窟',
    province: '甘肃 · 敦煌',
    x: 24,
    y: 35,
    colorId: 'tuhong',
    craft: '丝路矿石重彩壁画',
    story:
      '莫高窟历代壁画大量使用赤铁矿（敦煌陶土红）、西域青金石（群青）、天然蓝铜矿（石青）与孔雀石（石绿），历经千年风沙氧化仍古朴璀璨。'
  },
  {
    id: 'wanshan',
    name: '万山朱砂古镇',
    province: '贵州 · 铜仁',
    x: 52,
    y: 72,
    colorId: 'zhusha',
    craft: '千年辰砂开采与水飞提纯',
    story:
      '素有“中国丹砂王国”之称，两千余年开采史绵延不绝。所产天然硫化汞晶体色泽红艳纯正，为古代宫廷印泥、漆饰与重彩绘画首选。'
  },
  {
    id: 'suzhou',
    name: '苏州姜思序堂',
    province: '江苏 · 苏州',
    x: 82,
    y: 52,
    colorId: 'piaobi',
    craft: '国家级非遗 · 国画颜料制作技艺',
    story:
      '始创于清代康熙年间，以古法水飞研磨、漂胶制膏工艺闻名海内，完整保留缥碧、藤黄、胭脂、石青等江南清雅国画颜料制色法。'
  },
  {
    id: 'jingdezhen',
    name: '景德镇与汝窑脉系',
    province: '江西 · 景德镇',
    x: 73,
    y: 67,
    colorId: 'tianqing',
    craft: '影青 / 天青瓷釉烧制',
    story:
      '以高岭土配含铁釉料在还原气氛中高温窑变，烧成“雨过天青”与“青如天、明如镜”之釉色，代表中国陶瓷色彩美学巅峰。'
  },
  {
    id: 'huizhou',
    name: '徽州古墨工坊',
    province: '安徽 · 黄山',
    x: 74,
    y: 57,
    colorId: 'songyan',
    craft: '国家级非遗 · 徽墨制作技艺',
    story:
      '采黄山古松烧取松烟，配天然动物胶与冰片麝香经十万杵锤炼，成就“落纸如漆、万载存真”的松烟墨与墨分五色之韵。'
  },
  {
    id: 'yunnan',
    name: '滇中孔雀石矿脉',
    province: '云南 · 东川',
    x: 37,
    y: 78,
    colorId: 'shilv',
    craft: '天然孔雀石水飞石绿',
    story:
      '云南铜矿伴生优质天然孔雀石，经粗研、细磨、水漂分级得头绿至四绿，颗粒闪烁微光，是《千里江山图》青绿山水的灵魂所在。'
  }
]

// 官方雅集精选预设色盘（供「我的色单」一键载入与复刻）
export const CURATED_PALETTES = [
  {
    id: 'preset-song-tea',
    title: '宋韵茶室',
    scene: '网页设计',
    desc: '素茶白打底、天青与黛蓝定调，朱砂一点压阵',
    colorIds: ['tianqing', 'zhusha', 'dailan', 'chabai']
  },
  {
    id: 'preset-landscape',
    title: '千里江山',
    scene: '演示文稿',
    desc: '石青石绿青绿山水双峰，配藤黄暖光与素缟留白',
    colorIds: ['shiqing', 'shilv', 'tenghuang', 'gao']
  },
  {
    id: 'preset-dunhuang',
    title: '敦煌飞天',
    scene: '海报视觉',
    desc: '敦煌陶土红与群青青金石碰撞，苍黄乌金沉稳托底',
    colorIds: ['tuhong', 'qunqing', 'canghuang', 'wujin']
  },
  {
    id: 'preset-hanfu',
    title: '月白风清',
    scene: '服饰美学',
    desc: '江南清雅低饱和调性，缥碧海棠鹅黄轻盈柔和',
    colorIds: ['piaobi', 'haitang', 'ehuang', 'yuebai']
  },
  {
    id: 'preset-study',
    title: '竹影松烟',
    scene: '家居空间',
    desc: '竹青雅致、松烟紫檀厚重沉静，配象牙白透气',
    colorIds: ['zhuqing', 'zitan', 'songyan', 'xiangya']
  },
  {
    id: 'preset-rouge',
    title: '胭脂黛眉',
    scene: '文创包装',
    desc: '古典妆匣灵感，胭脂桃夭映衬青黛与温润茶白',
    colorIds: ['yanzhi', 'taohong', 'daihei', 'chabai']
  }
]

// 24 道听诗辨色精品题库（覆盖诗词、矿冶化学、历代器物与染色工艺）
export const QUIZ_BANK = [
  {
    prompt: '“雨过天青云破处，这般颜色做将来。”这句流传千古的瓷釉御批指向哪种传统色？',
    opts: ['tianqing', 'shiqing', 'yuebai', 'qingshui'],
    answer: 'tianqing',
    explain: '天青为五代后周柴世宗钦定瓷色，北宋汝窑将其推向顶峰。'
  },
  {
    prompt: '化学成分为天然硫化汞（HgS）、常用于宫殿大漆与传统印泥的正赤矿物颜料是？',
    opts: ['yanzhi', 'zhusha', 'qianse', 'tuhong'],
    answer: 'zhusha',
    explain: '朱砂取自天然辰砂矿（HgS），耐光性高达 95，是“丹青”之“丹”。'
  },
  {
    prompt: '北宋王希孟《千里江山图》大面积敷染、取自天然孔雀石矿脉的颜料是？',
    opts: ['piaobi', 'zhuqing', 'shilv', 'canglv'],
    answer: 'shilv',
    explain: '石绿由天然孔雀石 CuCO₃·Cu(OH)₂ 水飞研磨制成，色泽沉稳而具矿石光泽。'
  },
  {
    prompt: '“水皆缥碧，千丈见底。”南北朝吴均笔下澄澈如玉的溪水之色是？',
    opts: ['piaobi', 'shilv', 'qingshui', 'songhua'],
    answer: 'piaobi',
    explain: '缥碧见于《与朱元思书》，形容富春江青中带绿、澄澈见底的水色。'
  },
  {
    prompt: '源自西域红蓝花、提取红花醌苷制成的透明植物红颜料是？',
    opts: ['haitang', 'yanzhi', 'shiliu', 'taohong'],
    answer: 'yanzhi',
    explain: '胭脂由红蓝花精制而成，是工笔花鸟与古代仕女妆容的核心透明红。'
  },
  {
    prompt: '经丝绸之路自西域传入、以天然青金石研磨而成并闪耀敦煌壁画的蓝色是？',
    opts: ['huaqing', 'dailan', 'qunqing', 'bilan'],
    answer: 'qunqing',
    explain: '群青取自青金石矿，耐光性高达 99，历经千年仍鲜亮微紫。'
  },
  {
    prompt: '“九秋风露越窑开，夺得千峰翠色来。”唐代诗人陆龟蒙赞美的是哪种传奇瓷色？',
    opts: ['qingshui', 'tianqing', 'zhuqing', 'yuebai'],
    answer: 'qingshui',
    explain: '秘色青为唐代越窑贡瓷独创之青釉，出土于法门寺地宫，静谧如秋水。'
  },
  {
    prompt: '“轻胶十万杵，松烟入素笺。”采用黄山古松碳黑配动物胶锤炼而成的传统黑色是？',
    opts: ['wujin', 'songyan', 'xuanqing', 'qimo'],
    answer: 'songyan',
    explain: '松烟墨属于徽墨核心品类，入纸沉厚无燥光，成就“墨分五色”。'
  },
  {
    prompt: '《诗经》中称作“茹藘”、中国最早驯化使用的植物红染料（含茜素 C₁₄H₈O₄）是？',
    opts: ['qianse', 'zhusha', 'jiangzi', 'zheshi'],
    answer: 'qianse',
    explain: '茜色取自茜草根，先秦时期即用于染帛，暖红古朴。'
  },
  {
    prompt: '国画最经典的透明植物黄，取自海藤树天然树脂、与花青调和可得千般草绿的是？',
    opts: ['xionghuang', 'ehuang', 'tenghuang', 'minghuang'],
    answer: 'tenghuang',
    explain: '藤黄含藤黄酸，透明度极佳，是国画调色体系不可或缺的三原色之一。'
  },
  {
    prompt: '“月白风清，如此良夜何。”并非纯白、而是极淡蓝靛微染素绢而成的诗意浅色是？',
    opts: ['chabai', 'yuebai', 'gao', 'shuangse'],
    answer: 'yuebai',
    explain: '月白如月光洒在青瓦白墙上泛出的淡蓝微光，极具东方意境。'
  },
  {
    prompt: '元代黄公望浅绛山水不可或缺、以三氧化二铁与黏土矿物为主的暖棕红颜料是？',
    opts: ['zheshi', 'hupo', 'tuhong', 'zitan'],
    answer: 'zheshi',
    explain: '赭石沉着质朴，耐光性高达 99，与花青搭配构成浅绛山水的灵魂。'
  },
  {
    prompt: '以天然蓝铜矿（2CuCO₃·Cu(OH)₂）经水飞分级研磨、常与石绿并称“青绿山水双璧”的是？',
    opts: ['shiqing', 'qunqing', 'huaqing', 'dailan'],
    answer: 'shiqing',
    explain: '石青取自天然蓝铜矿，依粗细分为头青至四青，颗粒质感深沉华美。'
  },
  {
    prompt: '“桃之夭夭，灼灼其华。”《诗经》中以红花染液配乌梅酸调出的春桃浅红是？',
    opts: ['haitang', 'taohong', 'fentao', 'yanzhi'],
    answer: 'taohong',
    explain: '桃夭源自《诗经·周南》，娇嫩柔润而不俗艳，象征春日生机。'
  },
  {
    prompt: '在敦煌莫高窟壁画中广泛用作低饱和暖红底色、主要成分为天然赤铁矿 Fe₂O₃ 的颜料是？',
    opts: ['tuhong', 'zhusha', 'zhubiao', 'shiliu'],
    answer: 'tuhong',
    explain: '敦煌陶土红（土红）历经千年风沙仍不褪色，是丝路壁画的沉静基调。'
  },
  {
    prompt: '明代景泰年间在铜胎掐丝珐琅器上大放异彩、以氧化钴（CoO）发色的皇家蓝是？',
    opts: ['bilan', 'tianqing', 'shiqing', 'dailan'],
    answer: 'bilan',
    explain: '景泰蓝以铜胎掐丝点蓝烧制而成，钴蓝釉面华贵凝重，乃燕京八绝之一。'
  },
  {
    prompt: '将天然辰砂经精细水飞后漂浮在最上层、色泽较朱砂更偏橘红明艳的矿物红是？',
    opts: ['zhubiao', 'zhusha', 'xionghuang', 'qianse'],
    answer: 'zhubiao',
    explain: '朱膘是水飞辰砂最细的上层浮色，明丽温润，工笔设色与漆画皆珍之。'
  },
  {
    prompt: '化学成分为四硫化四砷（As₄S₄）、古代端午入酒且常用于古画暖金晕染的矿物橙黄是？',
    opts: ['xionghuang', 'tenghuang', 'canghuang', 'liuli'],
    answer: 'xionghuang',
    explain: '雄黄矿色橘黄炽烈，与雌黄伴生，也是成语“信口雌黄”的矿物文化渊源。'
  },
  {
    prompt: '以蓼蓝叶发酵提取靛蓝素制成、古人用来形容江南粉墙屋瓦与远山如眉的沉静深蓝是？',
    opts: ['dailan', 'huaqing', 'xuanqing', 'bilan'],
    answer: 'dailan',
    explain: '黛蓝源于古法发酵草木蓝靛，沉静含蓄，极具江南建筑与水墨意境。'
  },
  {
    prompt: '以氧化铁铅釉低温烧制、覆于明清紫禁城殿宇屋顶、在日光下流光溢彩的传统黄是？',
    opts: ['liuli', 'minghuang', 'hupo', 'xinghuang'],
    answer: 'liuli',
    explain: '琉璃黄烧制于琉璃瓦件之上，与朱红宫墙相映，构成中国宫殿经典色景。'
  },
  {
    prompt: '“浓妆淡抹总相宜”中，用苏木淡红加微量靛蓝套染而成的淡紫粉藕色是？',
    opts: ['fentao', 'jiangzi', 'taohong', 'haitang'],
    answer: 'fentao',
    explain: '藕荷如新采莲藕断面微透淡紫粉韵，宋清雅士服饰与织锦极爱此色。'
  },
  {
    prompt: '先秦时期未经漂染的天然蚕丝本色、素雅温润略带暖黄的传统白被称为？',
    opts: ['gao', 'yuebai', 'lianbai', 'shuangse'],
    answer: 'gao',
    explain: '缟即生丝织就的素白绢帛，《诗经》有“缟衣綦巾”，质朴清雅。'
  },
  {
    prompt: '以紫草素与茜草反复套染、唐代以降常作高品级礼服与宫廷锦缎重彩的深红紫是？',
    opts: ['jiangzi', 'zitan', 'qianse', 'yanzhi'],
    answer: 'jiangzi',
    explain: '绛紫深沉端庄，由赤入紫，是中国传统重彩礼仪色彩的代表之一。'
  },
  {
    prompt: '战国与汉代漆器中以天然生漆酚氧化聚合配铁粉发黑、光可鉴人的典雅深黑是？',
    opts: ['qimo', 'songyan', 'xuanqing', 'wujin'],
    answer: 'qimo',
    explain: '漆黑温润沉静，楚汉漆器以朱砂配漆黑，成就中国器物美学最早的高级撞色。'
  }
]

export const DEFAULT_LEADERBOARD = [
  { name: '沈清秋', score: 5, total: 5, time: 14.2, rank: '丹青宗师' },
  { name: '顾长风', score: 5, total: 5, time: 18.6, rank: '丹青宗师' },
  { name: '林疏影', score: 4, total: 5, time: 21.5, rank: '寻色雅士' }
]
