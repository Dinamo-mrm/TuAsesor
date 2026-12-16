# Puesta en marcha
1. Supabase > SQL Editor: ejecutar `001_inicial.sql`.
2. Authentication: desactivar el registro público. Invitar las 3 cuentas y definir contraseña (el sitio aún no tiene pantalla para aceptar invitaciones; usar "Add user").
3. Asignar roles:
   `update perfiles set rol='root' where id=(select id from auth.users where email='CORREO');`
   Igual con `admin`. Para el usuario: `set nombre='Carlos Eduardo Barahona', puede_pruebas=true`.
4. Publicar la carpeta `web/` (Vercel o Cloudflare Pages).
5. Google Analytics 4: crear propiedad y poner el ID `G-...` en `config.js`.

## Estado real
El login y los roles vienen de Supabase. Perfil, tareas, citas, resultados y permisos editados en pantalla aún se guardan en el navegador. Las preguntas y respuestas de ejemplo están en el código.
