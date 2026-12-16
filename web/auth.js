// Login real con Supabase y Google Analytics con consentimiento
(()=>{const sb=supabase.createClient(CFG.url,CFG.key);
const box=document.querySelector('#login .c');box.textContent='';
const mk=(t,p)=>box.appendChild(Object.assign(document.createElement(t),p));
const mail=mk('input',{type:'email',placeholder:'Correo',autocomplete:'username'});
const pass=mk('input',{type:'password',placeholder:'Contraseña',autocomplete:'current-password'});
const btn=mk('button',{textContent:'Entrar'}),msg=mk('p',{});
async function entrar(user){const {data,error}=await sb.from('perfiles').select('nombre,rol,puede_pruebas').eq('id',user.id).single();
if(error){msg.textContent='No se pudo leer tu perfil. Contacta al administrador.';return}
let i=db.users.findIndex(u=>u.id===user.id);if(i<0)i=db.users.push({id:user.id})-1;
Object.assign(db.users[i],{n:data.nombre||user.email,admin:data.rol!=='usuario',rol:data.rol==='usuario'?undefined:data.rol==='root'?'root':'admin',p:data.puede_pruebas});
save();setMe(i);location.hash='mio';show()}
btn.onclick=async()=>{const {data,error}=await sb.auth.signInWithPassword({email:mail.value,password:pass.value});if(error)msg.textContent='Correo o contraseña incorrectos.';else entrar(data.user)};
document.getElementById('acceso').addEventListener('click',()=>{if(me!==null)sb.auth.signOut()});
users=()=>{};db.users=db.users.filter(u=>u.id);setMe(null);show();
sb.auth.getSession().then(({data})=>data.session&&entrar(data.session.user));
if(CFG.ga&&confirm('¿Permites medir las visitas con Google Analytics?')){const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+CFG.ga;document.head.append(s);window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',CFG.ga)}
})();
