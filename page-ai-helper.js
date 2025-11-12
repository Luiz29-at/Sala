javascript:(function(){
/* Page AI Helper - bookmarklet com API key embutida
   Atenção: a chave abaixo está embutida no bookmarklet — não compartilhe o favorito.
*/
const DEFAULT_API_KEY = "AIzaSyAUtd1m1nm8XNidfIkzkIwUgNmWjszHiBo";

(async function pageAIHelper() {
  // utilitários
  const normalize = s => (s||'').toLowerCase().replace(/[^a-z0-9à-ú\s]/gi,' ').replace(/\s+/g,' ').trim();
  const tokenize = s => normalize(s).split(' ').filter(Boolean);
  function topKSentencesByOverlap(text, question, k=6) {
    const chunks = text.split(/(?<=[.?!\n])\s+/).map(c=>c.trim()).filter(Boolean);
    const qtokens = new Set(tokenize(question));
    const scores = chunks.map(chunk=>{
      const tokens = tokenize(chunk);
      let overlap = 0;
      for (const t of tokens) if (qtokens.has(t)) overlap++;
      return {chunk, score: overlap + Math.min(tokens.length/50,1)};
    });
    scores.sort((a,b)=>b.score - a.score);
    return scores.slice(0,k).filter(x=>x.score>0).map(x=>x.chunk);
  }

  // cria UI
  try { if (document.getElementById('page-ai-helper')) { document.getElementById('page-ai-helper').remove(); } } catch(e){}
  const css = `
  #page-ai-helper{position:fixed;right:12px;bottom:12px;width:380px;max-width:calc(100% - 24px);z-index:2147483647;font-family:Inter, Roboto, Arial, sans-serif}
  #page-ai-helper .card{background:#0f172a;color:#e6eef8;border-radius:10px;padding:12px;box-shadow:0 6px 18px rgba(2,6,23,0.6);border:1px solid rgba(255,255,255,0.02)}
  #page-ai-helper input, #page-ai-helper textarea, #page-ai-helper select{width:100%;box-sizing:border-box;margin-top:6px;padding:8px;border-radius:6px;border:1px solid rgba(255,255,255,0.06);background:transparent;color:inherit}
  #page-ai-helper button{margin-top:8px;padding:8px 10px;border-radius:8px;border:none;cursor:pointer;background:rgba(255,255,255,0.04);color:inherit}
  #page-ai-helper .small{font-size:12px;opacity:0.9}
  #page-ai-helper .result{margin-top:8px;max-height:300px;overflow:auto;padding:8px;background:rgba(255,255,255,0.03);border-radius:6px;white-space:pre-wrap}
  #page-ai-helper .close{position:absolute;right:8px;top:6px;cursor:pointer;font-weight:700}
  `;
  const root = document.createElement('div');
  root.id = 'page-ai-helper';
  root.innerHTML = `
    <style>${css}</style>
    <div class="card">
      <div style="display:flex;align-items:center;gap:8px;">
        <strong>Page AI Helper</strong>
        <span class="small" style="flex:1;text-align:right">Localiza respostas + IA</span>
        <span class="close" id="pah-close">✕</span>
      </div>
      <div class="small" style="margin-top:6px">Pergunta:</div>
      <textarea id="pah-q" rows="3" placeholder="Digite a pergunta ou selecione texto na página e aperte 'Usar seleção'"></textarea>
      <div style="display:flex;gap:6px;margin-top:6px;">
        <button id="pah-use-selection">Usar seleção</button>
        <button id="pah-find-page">Só localizar na página</button>
        <button id="pah-ai">Perguntar à IA</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px;align-items:center">
        <label class="small" style="margin:0;"><input type="checkbox" id="pah-include-page" checked> Incluir contexto da página</label>
        <select id="pah-model" style="width:160px">
          <option value="text-bison-001">text-bison-001</option>
        </select>
      </div>
      <div class="small" style="margin-top:6px">API Key (padrão inserida):</div>
      <input id="pah-key" placeholder="Cole sua API key aqui (opcional)">
      <div class="small" style="margin-top:6px">Resposta:</div>
      <div id="pah-result" class="result">—</div>
      <div style="display:flex;gap:6px;margin-top:8px;">
        <button id="pah-copy">Copiar resposta</button>
        <button id="pah-clear">Limpar</button>
        <button id="pah-hide">Fechar painel</button>
      </div>
      <div class="small" style="margin-top:8px;color:#cbd5e1">
        Atenção: chave embutida no bookmarklet. Recomendado usar backend para proteger a chave.
      </div>
    </div>
  `;
  document.body.appendChild(root);

  // eventos
  document.getElementById('pah-close').onclick = ()=>{ document.getElementById('page-ai-helper').remove(); };
  document.getElementById('pah-hide').onclick = ()=>{ document.getElementById('page-ai-helper').remove(); };
  const qEl = document.getElementById('pah-q');
  const keyEl = document.getElementById('pah-key');
  const resEl = document.getElementById('pah-result');
  const includePageEl = document.getElementById('pah-include-page');
  const modelEl = document.getElementById('pah-model');

  document.getElementById('pah-use-selection').onclick = ()=>{
    const sel = (window.getSelection && window.getSelection().toString()) || '';
    if (sel) qEl.value = sel;
    else alert('Selecione texto na página antes de usar esta opção.');
  };
  document.getElementById('pah-clear').onclick = ()=>{ qEl.value=''; resEl.textContent='—'; };
  document.getElementById('pah-copy').onclick = ()=>{
    const txt = resEl.innerText || '';
    if (!txt || txt==='—') return alert('Nada para copiar.');
    navigator.clipboard.writeText(txt).then(()=> alert('Copiado!'), ()=> alert('Falha ao copiar.'));
  };

  function collectPageText() {
    const nodes = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,p,li,td,th'));
    const texts = nodes.map(n=>n.innerText||'').filter(Boolean);
    if (texts.length===0) return document.body.innerText || '';
    return texts.join('\n\n');
  }

  document.getElementById('pah-find-page').onclick = ()=>{
    const q = qEl.value.trim();
    if (!q) return alert('Digite uma pergunta.');
    const pageText = collectPageText();
    const top = topKSentencesByOverlap(pageText, q, 8);
    if (top.length===0) {
      resEl.textContent = 'Nenhuma passagem relevante encontrada na página.';
    } else {
      resEl.textContent = 'Trechos relevantes encontrados na página:\n\n' + top.join('\n\n---\n\n');
    }
  };

  document.getElementById('pah-ai').onclick = async ()=>{
    const question = qEl.value.trim();
    if (!question) return alert('Digite uma pergunta.');
    const includePage = includePageEl.checked;
    const apiKey = (keyEl.value && keyEl.value.trim()) ? keyEl.value.trim() : DEFAULT_API_KEY;
    if (!apiKey) {
      alert('Nenhuma API key disponível. Cole sua chave ou embuta-a no bookmarklet.');
      return;
    }
    resEl.textContent = 'Gerando resposta — aguarde...';

    let context = '';
    if (includePage) {
      const pageText = collectPageText();
      const top = topKSentencesByOverlap(pageText, question, 6);
      if (top.length) context = 'Contexto extraído da página (trechos relevantes):\n' + top.join('\n\n');
      else context = 'Contexto extraído da página:\n' + pageText.slice(0,3000);
    }

    const systemInstr = `Você é um assistente objetivo. Priorize as informações do contexto quando estiverem presentes. Se complementar com conhecimento geral, deixe claro que está fazendo isso. Responda em português.`;
    const userPrompt = `${systemInstr}\n\n${context ? context + '\n\n' : ''}Pergunta: ${question}\n\nResponda de forma clara e curta; se for necessário, explique e cite trechos do contexto (entre aspas).`;

    const model = modelEl.value || 'text-bison-001';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta2/models/${encodeURIComponent(model)}:generateText?key=${encodeURIComponent(apiKey)}`;

    const body = { prompt: { text: userPrompt }, temperature: 0.2 };

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(body)
      });
      if (!resp.ok) {
        const txt = await resp.text();
        resEl.textContent = `Erro na API (status ${resp.status}):\n` + txt;
        return;
      }
      const data = await resp.json();
      let answer = '';
      if (data.candidates && data.candidates.length) {
        answer = data.candidates.map(c=> c.content || (c.output && c.output[0] && c.output[0].content) || JSON.stringify(c)).join('\n\n');
      } else if (data.output && Array.isArray(data.output)) {
        answer = data.output.map(o=> o.content || JSON.stringify(o)).join('\n\n');
      } else if (data.result || data.generatedText) {
        answer = data.result || data.generatedText;
      } else {
        answer = JSON.stringify(data, null, 2);
      }
      if (includePage) answer = '--- Resposta baseada no contexto da página ---\n\n' + answer;
      else answer = '--- Resposta gerada pela IA (sem contexto da página) ---\n\n' + answer;
      resEl.textContent = answer;
    } catch(err) {
      console.error(err);
      resEl.textContent = 'Erro ao chamar a API — veja console para detalhes.';
    }
  };

  console.log('Page AI Helper pronto — painel disponível no canto inferior direito.');
})();})();
```0
