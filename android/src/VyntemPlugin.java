package tech.vetorial.vyntem;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Pattern;

/** Parte nativa do Vyntenial: só a atualização do próprio app (baixar com andamento, conferir SHA-256 e abrir a instalação). Os dados ficam no WebView. */
@CapacitorPlugin(name = "Vyntem")
public class VyntemPlugin extends Plugin {
    // Só o APK publicado neste repositório (nome novo e antigo, na transição), sempre com SHA-256.
    private static final Pattern URL_PERMITIDA = Pattern.compile(
            "^https://github\\.com/tonysantquees95-code/(?:vyntenial|vyntem)/releases/download/[^/\\s?#]+/(?:vyntenial|vyntem)\\.apk$",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern SHA256 = Pattern.compile("^[0-9a-fA-F]{64}$");
    private static final long TAMANHO_MAXIMO = 512L * 1024 * 1024;

    private static boolean enderecoPermitido(String url, String sha) {
        return url != null && sha != null && URL_PERMITIDA.matcher(url).matches() && SHA256.matcher(sha).matches();
    }

    private static String sha256De(File arquivo) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(arquivo)) {
            byte[] b = new byte[64 * 1024];
            int n;
            while ((n = in.read(b)) > 0) md.update(b, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte x : md.digest()) hex.append(String.format("%02x", x));
        return hex.toString();
    }

    /** Baixa com teto de tamanho e confere o SHA-256 do arquivo já gravado (rehash antes de instalar). */
    private File baixarEConferir(String url, String sha, boolean comAndamento) throws Exception {
        File apk = new File(getContext().getCacheDir(), "vyntem-atualizacao.apk");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20_000);
        c.setReadTimeout(60_000);
        try {
            if (c.getResponseCode() != 200) throw new Exception("O download falhou (" + c.getResponseCode() + ").");
            // o GitHub redireciona o download para o armazenamento dele; fora disso (ou sem https) não segue
            URL fim = c.getURL();
            String host = fim.getHost().toLowerCase(Locale.ROOT);
            if (!"https".equals(fim.getProtocol()) || !(host.equals("github.com") || host.endsWith(".githubusercontent.com"))) {
                throw new Exception("Endereço de atualização não permitido.");
            }
            if (comAndamento && c.getContentLengthLong() > 0) atuTotal = c.getContentLengthLong();
            long feito = 0;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                byte[] b = new byte[64 * 1024];
                int n;
                while ((n = in.read(b)) > 0) {
                    feito += n;
                    if (feito > TAMANHO_MAXIMO) { apk.delete(); throw new Exception("A atualização é maior que o esperado. Nada foi instalado."); }
                    out.write(b, 0, n);
                    if (comAndamento) atuFeitos = feito;
                }
            }
        } finally { c.disconnect(); }
        if (!sha.equalsIgnoreCase(sha256De(apk))) { apk.delete(); throw new Exception("O arquivo baixado não confere com o publicado. Nada foi instalado."); }
        return apk;
    }

    private void abrirInstalacao(File apk, PluginCall call) {
        final Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        final Intent it = new Intent(Intent.ACTION_VIEW);
        it.setDataAndType(uri, "application/vnd.android.package-archive");
        it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try { getContext().startActivity(it); call.resolve(); }
                catch (Exception e) { call.reject("Não consegui abrir a instalação: " + e.getMessage()); }
            }
        });
    }

    private boolean podeInstalar() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void pedirTela(String id) {
        if ("instalar".equals(id)) abrirTela(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())), new Intent(Settings.ACTION_SECURITY_SETTINGS));
    }

    private void abrirTela(Intent... opcoes) {
        for (Intent i : opcoes) {
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                return;
            } catch (Exception e) { /* tenta a próxima */ }
        }
    }

    @PluginMethod
    public void instalarAtualizacao(final PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        if (!enderecoPermitido(url, sha)) {
            call.reject("Endereço de atualização não permitido.");
            return;
        }
        if (!podeInstalar()) {
            pedirTela("instalar");
            call.reject("Libere “Instalar apps desconhecidos” para o Vyntenial na tela que abriu e toque em Atualizar de novo.");
            return;
        }
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    // abre a tela de instalação do próprio Android (mais confiável que a sessão do instalador, que às vezes não mostra a confirmação)
                    abrirInstalacao(baixarEConferir(url, sha, false), call);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
                }
            }
        });
    }

    // ---- Atualização em duas etapas (igual à Mayvis AI): baixar com barra de andamento e instalar quando a pessoa tocar.
    private volatile String atuEstado = "parada";
    private volatile long atuFeitos = 0, atuTotal = 0;
    private volatile String atuErro = "";
    private volatile String atuSha = "";
    private File atuArquivo = null;

    @PluginMethod
    public void baixarAtualizacao(final PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        final long tamanho = call.getLong("tamanho", 0L);
        if (!enderecoPermitido(url, sha) || tamanho > TAMANHO_MAXIMO) {
            call.reject("Endereço de atualização não permitido.");
            return;
        }
        if (!podeInstalar()) {
            pedirTela("instalar");
            call.reject("Libere “Instalar apps desconhecidos” para o Vyntenial na tela que abriu e toque em Baixar de novo.");
            return;
        }
        if ("baixando".equals(atuEstado)) { call.resolve(); return; }
        atuEstado = "baixando"; atuFeitos = 0; atuTotal = tamanho; atuErro = ""; atuArquivo = null; atuSha = sha;
        call.resolve();
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    atuArquivo = baixarEConferir(url, sha, true);
                    atuEstado = "pronta";
                } catch (Exception e) {
                    atuErro = e.getMessage() == null ? "Não consegui baixar a atualização." : e.getMessage();
                    atuEstado = "erro";
                }
            }
        });
    }

    @PluginMethod
    public void progressoAtualizacao(PluginCall call) {
        JSObject o = new JSObject();
        o.put("estado", atuEstado);
        o.put("feitos", atuFeitos);
        o.put("total", atuTotal);
        o.put("erro", atuErro);
        call.resolve(o);
    }

    @PluginMethod
    public void instalarBaixada(final PluginCall call) {
        final File apk = atuArquivo;
        final String sha = atuSha;
        if (apk == null || !apk.isFile() || !SHA256.matcher(sha).matches()) { call.reject("Ainda não há atualização baixada."); return; }
        // reconfere o arquivo na hora de instalar: o que foi baixado pode ter sido trocado no cache
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    if (apk.length() > TAMANHO_MAXIMO || !sha.equalsIgnoreCase(sha256De(apk))) {
                        apk.delete(); atuArquivo = null; atuEstado = "erro";
                        call.reject("O arquivo baixado não confere com o publicado. Nada foi instalado.");
                        return;
                    }
                    abrirInstalacao(apk, call);
                } catch (Exception e) {
                    call.reject("Não consegui abrir a instalação: " + e.getMessage());
                }
            }
        });
    }
}
