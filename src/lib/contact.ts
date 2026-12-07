/**
 * お問い合わせフォームの入力チェック。
 * ブラウザ（入力中の案内）とサーバー（受付時の最終確認）の両方で同じ内容を使う。
 */

export interface ContactInput {
	lastName: string;
	firstName: string;
	email: string;
	phone: string;
	company: string;
	department: string;
	employees: string;
	type: string;
	message: string;
}

export type ContactField = keyof ContactInput;
export type ContactErrors = Partial<Record<ContactField, string>>;

export const FIELD_LABELS: Record<ContactField, string> = {
	lastName: '姓',
	firstName: '名',
	email: 'メールアドレス',
	phone: '電話番号',
	company: '会社名',
	department: '部署名',
	employees: '従業員数',
	type: 'お問い合わせ内容',
	message: 'ご相談内容の詳細',
};

export const LIMITS = {
	name: 50,
	email: 254,
	company: 100,
	department: 100,
	/** 入力欄は 3000 文字まで。AI研修のページでは追加項目がこの前に付くため、少し余裕を持たせる */
	message: 3500,
} as const;

/** 半角の数字とハイフンだけ。ハイフンの連続や、先頭・末尾のハイフンは不可。 */
export const PHONE_PATTERN = /^\d+(?:-\d+)*$/;
const EMAIL_PATTERN =
	/^[\w.!#$%&'*+/=?^`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

export const PHONE_MESSAGE = '数字とハイフンのみ（すべて半角）で入力してください。';

export interface ValidateOptions {
	/** 従業員数を聞かないフォームでは true（選ばれていてもよい） */
	employeesOptional?: boolean;
}

export function validateContact(input: ContactInput, options: ValidateOptions = {}): ContactErrors {
	const errors: ContactErrors = {};
	const need = (field: ContactField, verb = '入力') => {
		if (!input[field]) errors[field] = `${FIELD_LABELS[field]}を${verb}してください。`;
		return Boolean(input[field]);
	};

	if (need('lastName') && input.lastName.length > LIMITS.name) errors.lastName = `姓は${LIMITS.name}文字以内で入力してください。`;
	if (need('firstName') && input.firstName.length > LIMITS.name) errors.firstName = `名は${LIMITS.name}文字以内で入力してください。`;

	if (need('email')) {
		if (!EMAIL_PATTERN.test(input.email) || input.email.length > LIMITS.email) {
			errors.email = 'メールアドレスの形式が正しくありません。（半角で入力してください）';
		}
	}

	if (need('phone')) {
		const digits = input.phone.replace(/-/g, '').length;
		if (!PHONE_PATTERN.test(input.phone) || digits < 9 || digits > 15) errors.phone = PHONE_MESSAGE;
	}

	if (need('company') && input.company.length > LIMITS.company) errors.company = `会社名は${LIMITS.company}文字以内で入力してください。`;
	if (need('department') && input.department.length > LIMITS.department) errors.department = `部署名は${LIMITS.department}文字以内で入力してください。`;

	if (!options.employeesOptional) need('employees', '選択');
	need('type', '選択');

	if (input.message.length > LIMITS.message) errors.message = `${LIMITS.message}文字以内で入力してください。`;
	return errors;
}
