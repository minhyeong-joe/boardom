export type Language = 'en' | 'ko'

const english = {
  language: 'Language',
  accountAction: 'Account action',
  signIn: 'Sign in',
  signUp: 'Sign up',
  createAccount: 'Create your account',
  username: 'Username',
  email: 'Email address',
  password: 'Password',
  passwordHint: 'Use at least 8 characters.',
  usernameRequired: 'Enter a username.',
  invalidEmail: 'Enter a valid email address.',
  passwordRequired: 'Enter your password.',
  passwordTooShort: 'Use at least 8 characters for your password.',
  signInPreview: 'Sign-in preview complete. Authentication will be connected later.',
  signUpPreview: 'Sign-up preview complete. Account creation will be connected later.',
}

const korean: typeof english = {
  language: '언어',
  accountAction: '계정 메뉴',
  signIn: '로그인',
  signUp: '회원가입',
  createAccount: '계정 만들기',
  username: '사용자 이름',
  email: '이메일 주소',
  password: '비밀번호',
  passwordHint: '8자 이상 입력하세요.',
  usernameRequired: '사용자 이름을 입력하세요.',
  invalidEmail: '올바른 이메일 주소를 입력하세요.',
  passwordRequired: '비밀번호를 입력하세요.',
  passwordTooShort: '비밀번호를 8자 이상 입력하세요.',
  signInPreview: '로그인 화면 미리보기입니다. 로그인 기능은 추후 연결됩니다.',
  signUpPreview: '회원가입 화면 미리보기입니다. 계정 생성 기능은 추후 연결됩니다.',
}

export const translations = { en: english, ko: korean }
