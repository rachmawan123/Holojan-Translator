export interface MahjongTerm {
  id: string;
  japanese: string[];
  display: string;
  explanation: string;
  category: string;
  aliases?: string[];
}

export const GLOSSARY: MahjongTerm[] = [
  { id:"kan", japanese:["カン","槓"], display:"KAN", explanation:"A set of four identical tiles. You can declare an open, closed, or added Kan; after declaring it, you take a replacement draw.", category:"Calls", aliases:["kan"] },
  { id:"ron", japanese:["ロン"], display:"RON", explanation:"Win using another player's discard.", category:"Winning", aliases:["ron"] },
  { id:"chi", japanese:["チー","吃"], display:"CHI", explanation:"Call a sequence using a discard from the player on your left.", category:"Calls", aliases:["chi"] },
  { id:"pon", japanese:["ポン","碰"], display:"PON", explanation:"Call a triplet using another player's discard.", category:"Calls", aliases:["pon"] },
  { id:"tsumo", japanese:["ツモ","自摸"], display:"TSUMO", explanation:"Win by drawing the winning tile yourself.", category:"Winning", aliases:["tsumo"] },
  { id:"riichi", japanese:["立直","リーチ"], display:"RIICHI", explanation:"Declare a ready hand by paying one riichi stick.", category:"Hand state", aliases:["riichi","reach"] },
  { id:"tenpai", japanese:["聴牌","テンパイ"], display:"TENPAI", explanation:"A complete hand is one winning tile away.", category:"Hand state", aliases:["tenpai"] },
  { id:"iishanten", japanese:["一向聴","イーシャンテン"], display:"IISHANTEN", explanation:"One shanten step away from Tenpai.", category:"Hand state", aliases:["iishanten"] },
  { id:"agari", japanese:["和了","アガリ","あがり"], display:"AGARI", explanation:"A completed winning hand.", category:"Winning", aliases:["agari"] },
  { id:"yaku", japanese:["役"], display:"YAKU", explanation:"A qualifying pattern required to win in Riichi Mahjong.", category:"Scoring", aliases:["yaku"] },
  { id:"dora", japanese:["ドラ"], display:"DORA", explanation:"Bonus tile that adds Han to a winning hand.", category:"Scoring", aliases:["dora"] },
  { id:"han", japanese:["翻","ハン"], display:"HAN", explanation:"Scoring unit used to calculate a hand's value.", category:"Scoring", aliases:["han"] },
  { id:"fu", japanese:["符"], display:"FU", explanation:"Minipoints used in hand scoring.", category:"Scoring", aliases:["fu"] },
  { id:"furiten", japanese:["振聴","フリテン"], display:"FURITEN", explanation:"A restriction that prevents winning on a discard while Furiten applies.", category:"Hand state", aliases:["furiten"] },
  { id:"oya", japanese:["親","おや"], display:"OYA", explanation:"The dealer seat.", category:"Players", aliases:["oya","dealer"] },
  { id:"ko", japanese:["子"], display:"KO", explanation:"A non-dealer player.", category:"Players", aliases:["ko"] },
  { id:"ryuukyoku", japanese:["流局","りゅうきょく"], display:"RYUUKYOKU", explanation:"A drawn hand with no winner; the exact outcome depends on the draw type.", category:"Hand result", aliases:["ryuukyoku","draw"] },
  { id:"mangan", japanese:["満貫","マンガン"], display:"MANGAN", explanation:"A capped basic hand value.", category:"Scoring", aliases:["mangan"] },
  { id:"pinfu", japanese:["平和","ピンフ"], display:"PINFU", explanation:"A no-points hand pattern.", category:"Yaku", aliases:["pinfu"] },
  { id:"tanyao", japanese:["断么九","タンヤオ"], display:"TANYAO", explanation:"A hand made entirely of simple tiles (2–8).", category:"Yaku", aliases:["tanyao"] },
  { id:"toitoi", japanese:["対々和","トイトイ"], display:"TOITOI", explanation:"A hand made of four triplets or quads and a pair.", category:"Yaku", aliases:["toitoi"] },
  { id:"yakuman", japanese:["役満","ヤクマン"], display:"YAKUMAN", explanation:"A top-limit hand value.", category:"Scoring", aliases:["yakuman"] },
  { id:"bakaze", japanese:["場風"], display:"BAKAZE", explanation:"The prevailing wind for the current round.", category:"Winds", aliases:["bakaze","round wind"] },
  { id:"jikaze", japanese:["自風"], display:"JIKAZE", explanation:"Your seat wind.", category:"Winds", aliases:["jikaze","seat wind"] },
  { id:"manzu", japanese:["萬子","マンズ"], display:"MANZU", explanation:"Character-suit tiles.", category:"Tiles", aliases:["manzu","man"] },
  { id:"pinzu", japanese:["筒子","ピンズ"], display:"PINZU", explanation:"Circle-suit tiles.", category:"Tiles", aliases:["pinzu","pin"] },
  { id:"souzu", japanese:["索子","ソーズ"], display:"SOUZU", explanation:"Bamboo-suit tiles.", category:"Tiles", aliases:["souzu","sou"] },
  { id:"jihai", japanese:["字牌"], display:"JIHAI", explanation:"Honor tiles: winds and dragons.", category:"Tiles", aliases:["jihai","honor tiles"] }
];
