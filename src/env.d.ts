/// <reference types="astro/client" />

declare namespace App {
	interface Locals {
		/** 管理画面にログイン済みかどうか（ミドルウェアが設定する）。 */
		isAdmin: boolean;
	}
}
