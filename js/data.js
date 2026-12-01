'use strict';
/* 肉付け英語: 中身(場面・芯・肉付け)
   芯 = 「これ1つ覚えれば、その場面のほとんどで通じる」ひとこと。
   肉付け = 芯が口から出るようになってから、1つずつ足していく言い方。
   英語は「50歳くらいの大人の男性が、ふつうに使う」くらいの言葉づかい(教科書すぎず、くだけすぎず)。

   カードの項目:
     type  say = 自分から言う / reply = 相手に言われて返す(they が相手のことば)
     scene どんな場面か(日本語)  en 英語  ja 意味
     ok    これも正解にする言い方(音声の聞き取り用。小文字・記号なしで書く)
     range これ1つで、どこまで使えるか  note 50代のひとこと  tip 言い方のコツ
     mist  よくある間違い [正規表現(言った文に当てる), なぜ(文法の説明)]
     meat  肉付け(同じ形の小さなカード) */
var SCENES = [
  {
    id: 'aisatsu', n: 'あいさつ', e: '👋',
    lead: 'まずはこの9つ。これだけで、会ってから別れるまで困りません。',
    cores: [
      {
        id: 'a1', type: 'say', scene: '人に会ったとき(朝・昼・夜、いつでも)', en: 'Hi, how are you?', ja: 'こんにちは、元気ですか?',
        ok: ['hi how are you doing', 'hello how are you', 'hey how are you'],
        range: '朝でも夜でも、近所の人・お店の人・初めての人にも、これ1つでOK。',
        note: 'Hello より少しやわらかく、Hey ほどくだけない。大人がいちばんふつうに使う形です。',
        tip: 'how ARE you の are を少し強く。最後は下げて言います。',
        mist: [
          ['how you are', '質問のときは are を前に出します(疑問文の語順)。how ARE you の順です。'],
          ['^(hi )?how you', '「元気ですか」の「ですか」にあたる are が抜けています。How are you? の are は「〜の状態ですか」をつくる言葉(be動詞)です。'],
          ['how do you do', 'How do you do? は今ではほとんど使わない、古くてかたい言い方です。']
        ],
        meat: [
          { id: 'a1m1', en: 'Good morning.', ja: 'おはようございます', when: '朝だけ(だいたい11時ごろまで)', ok: ['morning'], note: '短く Morning. だけでもOK。' },
          { id: 'a1m2', en: "How's it going?", ja: '調子はどう?', when: '知り合いに、少し気軽に', ok: ['how is it going'], note: 'How are you? と同じ意味。顔見知りにはこちらもよく使います。' },
          { id: 'a1m3', en: 'Good to see you.', ja: '会えてうれしいです', when: '知っている人に、また会えたとき', ok: ['good to see you again', 'nice to see you'], note: '初めての人には使いません(初めては meet)。' },
          { id: 'a1m4', en: 'How have you been?', ja: 'お元気でしたか?', when: 'しばらく会っていなかった人に', ok: ['how you been'], note: '「会っていない間ずっと」なので have been の形です。' },
          { id: 'a1m5', en: 'Long time no see.', ja: '久しぶり!', when: '久しぶりに会った知り合いに', ok: [], note: '文法としては変わった形ですが、決まり文句としてそのまま使います。' }
        ]
      },
      {
        id: 'a2', type: 'reply', scene: '「元気?」と聞かれたとき', they: 'Hi, how are you?', en: 'Good, thanks. And you?', ja: '元気です、ありがとう。あなたは?',
        ok: ['good thanks and you', 'good thank you and you', 'i am good thanks and you', 'good thanks you', 'fine thanks and you', 'pretty good thanks and you', 'good thanks how about you', 'good thanks how are you'],
        range: 'How are you? と聞かれたら、だれにでもこれで返せます。',
        note: '学校で習う I\'m fine, thank you. And you? はまちがいではありませんが、少し教科書っぽく聞こえます。Good, thanks. で十分です。',
        tip: 'And YOU? の you を強く、上げて言うと「あなたは?」が伝わります。',
        mist: [
          ['^thank(s)? good', '答え(Good)を先に、お礼(thanks)をあとにするのが自然です。'],
          ['and you$', '']
        ],
        meat: [
          { id: 'a2m1', en: 'Pretty good, thanks.', ja: 'いい感じです、ありがとう', when: '元気なときの、いちばんよく聞く返し', ok: ['pretty good thank you'], note: 'pretty は「かなり」。「まあまあ」ではなく「なかなかいい」です。' },
          { id: 'a2m2', en: 'Not bad. How about you?', ja: '悪くないです。あなたは?', when: 'ふつうの日に', ok: ['not bad and you', 'not bad you'], note: '日本語の「まあまあ」に近い、気楽な返しです。' },
          { id: 'a2m3', en: 'Doing well, thanks.', ja: '元気にやってます', when: '仕事の相手など、少していねいに', ok: ['i am doing well thanks', 'doing well thank you'], note: '前の I\'m は言わなくても通じます。' },
          { id: 'a2m4', en: 'A little tired, but good.', ja: '少し疲れてるけど、元気です', when: '本当の気分を少し言いたいとき', ok: ['a little tired but good thanks', 'little tired but good'], note: '本当の気分をひとこと足すと、会話が続きます。' }
        ]
      },
      {
        id: 'a3', type: 'say', scene: '初めて会った人に', en: 'Nice to meet you.', ja: 'はじめまして(お会いできてうれしいです)',
        ok: ['nice to meet you too', 'it is nice to meet you', 'good to meet you'],
        range: '初対面ならだれにでも。仕事でも旅行先でも使えます。',
        note: '握手しながら言うことが多いです。',
        tip: 'meet you はつなげて「ミーチュー」のように言うと自然です。',
        mist: [
          ['nice meet', '「会えて」の「〜して」にあたる to が抜けています。Nice to meet you. = 会えて(to meet you)うれしい(nice)。'],
          ['nice to see you', 'see you は「もう知っている人にまた会う」とき。初めての人には meet を使います。'],
          ['nice to meeting', 'to のあとは meet(もとの形)です。']
        ],
        meat: [
          { id: 'a3m1', en: "I'm Nobu.", ja: 'ノブです', when: '名前を言うとき(Nice to meet you. のあとに)', ok: ['i am nobu', 'i am nobu nice to meet you', 'my name is nobu'], note: 'My name is 〜 より I\'m 〜 のほうが自然です。', name: true },
          { id: 'a3m2', en: 'Nice to meet you, too.', ja: 'こちらこそ、はじめまして', when: '相手が先に Nice to meet you. と言ったとき', ok: ['nice to meet you too', 'you too'], note: '最後の too で「こちらこそ」。You too. だけでもOK。' },
          { id: 'a3m3', en: 'Please call me Nobu.', ja: 'ノブと呼んでください', when: '呼び方を伝えたいとき', ok: ['call me nobu', 'just call me nobu'], note: 'Just call me Nobu. もよく使います。', name: true },
          { id: 'a3m4', en: 'It was nice meeting you.', ja: 'お会いできてよかったです', when: '初めて会った人と別れるとき', ok: ['nice meeting you', 'it was nice to meet you', 'it was nice meeting you'], note: '別れぎわは過去の形(was)と meeting になります。' }
        ]
      },
      {
        id: 'a4', type: 'say', scene: '何かしてもらったとき', en: 'Thank you.', ja: 'ありがとう',
        ok: ['thanks', 'thank you so much', 'thank you very much'],
        range: '小さなことでも大きなことでも、まずはこれ1つで。',
        note: 'お店で物を受け取ったとき、ドアを開けてもらったときも Thank you. を言うのがふつうです。',
        tip: 'th は舌先を前歯に軽くあてて。「サンキュー」より「センキュー」に近い音です。',
        mist: [
          ['^thank$', 'thank のあとに「だれに」の you が要ります。thank you(あなたに感謝)。短くするなら thanks。'],
          ['thank you very$', 'very だけでは終われません。Thank you very much. まで言います。']
        ],
        meat: [
          { id: 'a4m1', en: 'Thanks a lot.', ja: 'どうもありがとう', when: '気軽に、でもしっかりお礼を言いたいとき', ok: ['thanks so much', 'thank you so much'], note: '' },
          { id: 'a4m2', en: 'Thanks for your help.', ja: '助けてくれてありがとう', when: '手伝ってもらったとき', ok: ['thank you for your help', 'thanks for the help'], note: 'Thanks for 〜 で「〜をありがとう」。何にでも使えます。' },
          { id: 'a4m3', en: 'I appreciate it.', ja: '感謝します', when: '本当に助かったとき・大人らしく', ok: ['i really appreciate it', 'appreciate it'], note: '50代の男性が言うと、落ち着いた感じのお礼になります。' }
        ]
      },
      {
        id: 'a5', type: 'reply', scene: '「ありがとう」と言われたとき', they: 'Thank you.', en: "You're welcome.", ja: 'どういたしまして',
        ok: ['you are welcome', 'your welcome'],
        range: 'お礼を言われたら、いつでもこれで。',
        note: '',
        tip: 'You\'re は「ユア」と短く。WEL-come の wel を強く。',
        mist: [
          ['^welcome$', 'Welcome. だけだと「いらっしゃいませ・ようこそ」になります。You\'re welcome. まで言います。']
        ],
        meat: [
          { id: 'a5m1', en: 'No problem.', ja: 'いいんですよ', when: '小さなことへのお礼に', ok: ['no problem at all', 'no worries'], note: 'No worries. も同じくらいよく使います。' },
          { id: 'a5m2', en: 'My pleasure.', ja: 'よろこんで', when: '少していねいに。お店の人がよく使う', ok: ['it is my pleasure', 'it was my pleasure'], note: '' },
          { id: 'a5m3', en: 'Anytime.', ja: 'いつでもどうぞ', when: '知り合いに、気さくに', ok: ['any time'], note: '' }
        ]
      },
      {
        id: 'a6', type: 'say', scene: '人に声をかけるとき・前を通るとき', en: 'Excuse me.', ja: 'すみません',
        ok: ['excuse me please', 'oh excuse me'],
        range: '話しかける前・人の前を通るとき・ちょっと失礼するとき、全部これ。',
        note: 'ぶつかってしまったときは Sorry. のほうが合います(肉付けで)。',
        tip: 'ex-CUSE me の cuse を強く。「エクスキューズミー」より「スキューズミー」くらいでも通じます。',
        mist: [
          ['excuse$', 'excuse のあとに me が要ります。Excuse me. =(わたしを)ちょっと許してね、という形です。']
        ],
        meat: [
          { id: 'a6m1', en: 'Sorry.', ja: 'ごめんなさい', when: 'ぶつかった・まちがえたとき', ok: ['oh sorry', 'sorry about that', 'i am sorry'], note: '英語の Sorry. は、日本語の「すみません」ほど何にでもは使いません。' },
          { id: 'a6m2', en: 'Excuse me, can I ask you something?', ja: 'すみません、ちょっと聞いてもいいですか?', when: '道や場所をたずねる前に', ok: ['excuse me can i ask you a question', 'excuse me could i ask you something'], note: 'Can I 〜? で「〜してもいい?」。とても使える形です。' },
          { id: 'a6m3', en: 'Excuse me, can I get by?', ja: 'すみません、通してください', when: '混んでいる所で前を通りたいとき', ok: ['excuse me can i get through', 'excuse me could i get by'], note: '' }
        ]
      },
      {
        id: 'a7', type: 'say', scene: '相手の言ったことが聞き取れなかったとき', en: 'Sorry?', ja: 'え、なんですか?',
        ok: ['sorry', 'pardon', 'pardon me', 'excuse me', 'sorry what'],
        range: '語尾を上げて Sorry? と言うだけで、相手はもう一度言ってくれます。',
        note: '聞き取れないのは当たり前。これがあると安心して話せます。いちばん大事な芯かもしれません。',
        tip: '最後をはっきり上げて「ソーリー↑」。',
        mist: [],
        meat: [
          { id: 'a7m1', en: 'Could you say that again?', ja: 'もう一度言ってもらえますか?', when: 'ていねいに頼みたいとき', ok: ['can you say that again', 'could you say it again', 'could you repeat that'], note: 'Could you 〜? で「〜してもらえますか」。ていねいなお願いの形です。' },
          { id: 'a7m2', en: 'Could you speak more slowly?', ja: 'もう少しゆっくり話してもらえますか?', when: '速くて聞き取れないとき', ok: ['could you speak slowly', 'can you speak more slowly', 'could you speak a little slower', 'could you speak slower'], note: '' },
          { id: 'a7m3', en: "I'm still learning English.", ja: '英語はまだ勉強中なんです', when: '話す前に、ひとこと伝えておきたいとき', ok: ['i am still learning english', 'i am learning english'], note: 'これを言うと、相手がゆっくり・やさしく話してくれます。' },
          { id: 'a7m4', en: 'What does that mean?', ja: 'それはどういう意味ですか?', when: '知らない言葉が出てきたとき', ok: ['what does it mean', 'what is that mean'], note: '' }
        ]
      },
      {
        id: 'a8', type: 'say', scene: '別れるとき', en: 'Have a good day.', ja: 'よい一日を',
        ok: ['have a nice day', 'have a great day'],
        range: 'お店を出るとき・人と別れるとき、だれにでも。',
        note: 'Goodbye. は少し大げさ・さみしい感じになることがあります。ふだんはこちら。',
        tip: 'have a はつなげて「ハヴァ」。',
        mist: [
          ['^have good day', '「1つの(よい一日)」をあらわす a が抜けています。Have a good day.'],
          ['^good day$', 'Good day. だけだと、古い・地方の言い方に聞こえます。Have a good day. まで言います。']
        ],
        meat: [
          { id: 'a8m1', en: 'See you.', ja: 'またね', when: 'また会う知り合いに', ok: ['see you later', 'see ya', 'see you soon'], note: 'See you later. もふつうに使います。' },
          { id: 'a8m2', en: 'Take care.', ja: '気をつけて・お元気で', when: '別れぎわに、気づかいをこめて', ok: ['take care of yourself'], note: '大人らしい、あたたかい別れのことばです。' },
          { id: 'a8m3', en: 'Have a good weekend.', ja: 'よい週末を', when: '金曜日などに', ok: ['have a nice weekend', 'have a great weekend'], note: 'day を weekend や trip(旅行)に変えるだけで使い回せます。' },
          { id: 'a8m4', en: 'Nice talking to you.', ja: '話せてよかったです', when: '少し話した人と別れるとき', ok: ['nice talking with you', 'it was nice talking to you', 'it was nice talking with you'], note: '' }
        ]
      },
      {
        id: 'a9', type: 'reply', scene: '「よい一日を」と言われたとき', they: 'Have a good day.', en: 'You too.', ja: 'あなたも',
        ok: ['you too thanks', 'thanks you too', 'thank you you too', 'same to you'],
        range: 'Have a good day. / Have a nice weekend. など、何を言われても You too. で返せます。',
        note: '2語だけ。これが言えると、お店でのやりとりがぐっと自然になります。',
        tip: 'YOU を強く、too は軽く。',
        mist: [
          ['^too$', '「あなたも」の you が要ります。You too.'],
          ['^me too', 'Me too. は「わたしも」。言われたことを相手に返すときは You too.(あなたも)です。']
        ],
        meat: [
          { id: 'a9m1', en: 'Thanks, you too.', ja: 'ありがとう、あなたも', when: '少していねいに返すとき', ok: ['thank you you too', 'thanks same to you'], note: '' },
          { id: 'a9m2', en: 'Same to you.', ja: 'あなたもね', when: '同じことを返すとき(少し落ち着いた言い方)', ok: [], note: '' }
        ]
      }
    ]
  },
  { id: 'kaimono', n: '買い物', e: '🛒', soon: true },
  { id: 'michi', n: '道をたずねる', e: '🗺️', soon: true },
  { id: 'tasukeru', n: '困っている人を助ける', e: '🤝', soon: true },
  { id: 'resutoran', n: 'お店で食べる', e: '🍽️', soon: true }
];

/* 間違えた言葉の「役目」(足りない言葉があったときの説明に使う) */
var WORD_ROLE = {
  to: '「〜すること・〜して」をつなぐ言葉(to)',
  are: '「〜ですか・〜です」をつくる言葉(be動詞の are)',
  is: '「〜です」をつくる言葉(be動詞の is)',
  am: '「わたしは〜です」の am(be動詞)',
  a: '「1つの」をあらわす a(英語は数えられる物に a をつける)',
  the: '「その」をあらわす the',
  you: '「あなた」— 英語は、だれのことかを省かずに言います',
  i: '「わたしは」— 英語は主語(だれが)を省きません',
  me: '「わたしを・わたしに」の me',
  do: '質問をつくる do',
  does: '質問をつくる does(相手が「それ・彼」のとき)',
  can: '「〜できる・〜してもいい?」の can',
  could: 'ていねいなお願いの could',
  have: '「持つ・すごす」の have',
  for: '「〜のために・〜をありがとう」の for',
  and: '「そして」の and',
  how: '「どう・どんな」の how',
  again: '「もう一度」の again',
  too: '「〜も」の too',
  much: 'very のあとにつく much(「とても」)',
  thanks: 'お礼の thanks',
  good: '「よい」の good'
};
