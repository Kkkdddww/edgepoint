// 배포 설정. 로컬(dev-server)에서는 /api/scout, 배포본에서는 Supabase Edge Function을 부른다.
window.FC_CONFIG = {
  apiUrl: ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "/api/scout"
    : "https://YOUR-PROJECT-REF.supabase.co/functions/v1/scout",
};
