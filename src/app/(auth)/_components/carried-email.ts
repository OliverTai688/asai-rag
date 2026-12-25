// 從註冊頁帶到登入頁的信箱。只放在這個分頁的記憶體：不進網址，也不寫進瀏覽器的儲存空間。
let carriedEmail = "";

export function carryEmailToLogin(email: string) {
  carriedEmail = email.trim();
}

export function peekCarriedEmail() {
  return carriedEmail;
}

export function clearCarriedEmail() {
  carriedEmail = "";
}
