// A successful auth API response is not proof that an email reached the inbox.
export function authPending(kind) {
  return ({signup:'회원가입 요청 중…',signin:'로그인 중…',resend:'인증메일 재발송 요청 중…',reset:'비밀번호 재설정 메일 요청 중…'})[kind];
}

export function authSuccess(kind, data, email) {
  if (kind === 'signup' && !data?.session) {
    return {state:'notice',text:`회원가입 요청이 접수되었습니다. ${email}의 메일함(스팸함 포함)에서 인증메일을 확인하고 링크를 누른 뒤 로그인해 주세요. 메일 도착 여부는 확인할 수 없습니다. 이미 가입했다면 바로 로그인해 주세요.`};
  }
  if (kind === 'resend') {
    return {state:'notice',text:`인증메일 재발송 요청이 접수되었습니다. ${email}의 메일함과 스팸함을 확인해 주세요. 메일이 도착하기까지 시간이 걸릴 수 있습니다.`};
  }
  if (kind === 'reset') {
    return {state:'notice',text:`비밀번호 재설정 요청이 접수되었습니다. ${email}의 메일함과 스팸함을 확인해 주세요. 수신 여부는 확인할 수 없습니다.`};
  }
  if (data?.session) return {state:'success',text:'로그인되었습니다. 기록 동기화를 시작합니다.'};
  return {state:'error',text:'로그인 세션을 확인하지 못했습니다. 다시 로그인해 주세요.'};
}

export function authFailure(err, kind) {
  const code=err?.code||'', message=String(err?.message||'');
  if (code==='email_address_not_authorized') return '인증메일을 발송할 수 없습니다. 현재 메일 서비스가 허용하는 이메일 주소만 사용할 수 있습니다. 관리자에게 메일 설정을 요청해 주세요.';
  if (code==='over_email_send_rate_limit' || code==='over_request_rate_limit' || err?.status===429) return '요청 횟수 제한에 걸렸습니다. 잠시 후 다시 시도해 주세요. 기존에 받은 인증메일도 확인해 주세요.';
  if (code==='email_not_confirmed') return '아직 이메일 인증이 완료되지 않았습니다. 가입할 때 받은 인증메일의 링크를 누르거나, 인증메일 재발송 버튼을 이용해 주세요.';
  if (code==='invalid_credentials') return '이메일 또는 비밀번호가 올바르지 않습니다. 가입한 이메일 주소와 비밀번호를 다시 확인해 주세요.';
  if (['user_already_exists','email_exists'].includes(code)) return '이미 등록된 이메일입니다. 로그인하거나 비밀번호 재설정을 이용해 주세요.';
  if (code==='weak_password') return '비밀번호가 안전하지 않습니다. 8자 이상으로, 숫자·문자 등을 조합해 다시 입력해 주세요.';
  if (code==='signup_disabled' || code==='email_provider_disabled') return '현재 이메일 회원가입이 비활성화되어 있습니다. 관리자에게 문의해 주세요.';
  if (code==='email_address_invalid' || code==='validation_failed') return '이메일 주소 또는 입력 정보를 확인해 주세요.';
  if (code==='user_not_found' && kind==='resend') return '인증메일 재발송을 완료하지 못했습니다. 가입에 사용한 이메일로 다시 시도해 주세요.';
  if (/error sending|sending.*email|smtp/i.test(message)) return '메일 발송에 실패했습니다. 메일 서비스 설정이나 발송 제한을 확인해야 합니다. 잠시 후 다시 시도해 주세요.';
  if (err?.name==='AuthRetryableFetchError'||err?.status===0||/failed to fetch|network|timeout/i.test(message)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  return ({signup:'회원가입',signin:'로그인',resend:'인증메일 재발송',reset:'비밀번호 재설정'})[kind]+'에 실패했습니다. 잠시 후 다시 시도해 주세요.'+(code&&/^[a-z0-9_]+$/.test(code)?' (오류 코드: '+code+')':'');
}
