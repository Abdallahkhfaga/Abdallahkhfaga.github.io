/* إعدادات الاتصال بقاعدة بيانات المحل (Supabase).
   المفتاح ده "publishable" ومعمول عشان يتحط في الموقع، ومش بيدّي أي صلاحية تعديل:
   التعديل متاح بس للأدمن بعد تسجيل الدخول. */
window.KH_CONFIG = {
  url: 'https://ciaiglfzsibhxkqgmsxc.supabase.co',
  key: 'sb_publishable_Q8xSMXwIuAW4BhiqWm6HZQ_OcTDxfCx',
  bucket: 'product-images'
};
window.khDb = window.supabase.createClient(window.KH_CONFIG.url, window.KH_CONFIG.key);
/* الصورة إما في مخزن Supabase، أو جوه الموقع نفسه في فولدر images/products */
window.khImg = (path) => !path ? '' : path.startsWith('images/') ? path : `${window.KH_CONFIG.url}/storage/v1/object/public/${window.KH_CONFIG.bucket}/${encodeURI(path)}`;
