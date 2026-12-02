const id = value => Number.isSafeInteger(value) && value > 0;
export function professionalPresentationCode(professional) {
  if (!id(professional?.id) || typeof professional.nome !== 'string' || !professional.nome.trim() || professional.nome.length > 120) return '';
  return `PHY1:${professional.id}:${encodeURIComponent(professional.nome)}`;
}
export function parseProfessionalCode(value) {
  if (typeof value !== 'string' || value.trim().length > 1600) return null;
  const parts=value.trim().split(':');
  if(parts.length!==3||parts[0]!=='PHY1'||!/^\d+$/.test(parts[1]))return null;
  try { const nome=decodeURIComponent(parts[2]), profissionalId=Number(parts[1]);
    return id(profissionalId)&&nome.trim()&&nome.length<=120 ? {profissionalId,nomeProfissionalConfirmado:nome} : null;
  } catch { return null; }
}
export function studentRequestBody({code,service,whatsapp,authorizeLink},operacao) {
  const professional=parseProfessionalCode(code), servico=typeof service==='string'?service.trim():'';
  const phone=typeof whatsapp==='string'?whatsapp.trim():'';
  if(!professional||!servico||servico.length>120||phone&&!/^\d{10,15}$/.test(phone)||authorizeLink!==true)
    throw new Error('Confira o código, serviço e WhatsApp (somente números, opcional) e autorize o vínculo após aprovação.');
  return JSON.stringify({operacao,...professional,servico,whatsapp:phone||null});
}
export function readStudentRequest(raw,owner) {
  if(raw===null)return null;
  try {const op=JSON.parse(raw);
    if(op.version!==1||op.owner!==owner||!['request','cancel'].includes(op.kind)||op.rejected&&! [400,404,409].includes(op.rejected))throw Error();
    if(op.kind==='cancel'){if(!id(op.id))throw Error();}
    else {const body=JSON.parse(op.body);if(typeof op.body!=='string'||!id(body.profissionalId)||typeof body.servico!=='string'||!body.servico.trim()||
      typeof body.nomeProfissionalConfirmado!=='string'||typeof body.operacao!=='string'||!body.operacao||'usuarioId' in body)throw Error();}
    return op;
  } catch {throw new Error('A solicitação salva precisa ser conferida. Os dados locais foram preservados.');}
}
