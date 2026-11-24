export interface Client {
	name: string;
	/** public/images/clients/ 配下のファイル名 */
	file: string;
}

/** 掲載順は 01〜15 のファイル番号どおり。 */
export const clients: Client[] = [
	{ name: 'Honda Trading', file: '01-honda-trading.png' },
	{ name: 'Paloma', file: '02-paloma.png' },
	{ name: '阿波銀行', file: '03-awa-bank.png' },
	{ name: '北陸銀行', file: '04-hokuriku-bank.png' },
	{ name: 'J-MAX', file: '05-j-max.png' },
	{ name: '株式会社サクラクレパス', file: '06-sakura-creapas.png' },
	{ name: 'オルガノ', file: '07-organo.png' },
	{ name: '東テク', file: '08-touteku.png' },
	{ name: '共栄火災', file: '09-kyoei-kasai.png' },
	{ name: 'Samantha Thavasa Japan Limited', file: '10-samantha-thavasa.png' },
	{ name: 'ABDi AUTOBACS digital initiative', file: '11-abdi.png' },
	{ name: 'NAMICS', file: '12-namics.png' },
	{ name: '株式会社オーイーシー', file: '13-oec.png' },
	{ name: '帝国不動産', file: '14-teikoku-fudosan.png' },
	{ name: 'O-net', file: '15-o-net.png' },
];
