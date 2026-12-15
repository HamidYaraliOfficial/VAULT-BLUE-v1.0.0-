// Re-signs an already zip-aligned APK with v1 + v2 + v3 using Google's apksig library (bundled inside uber-apk-signer.jar).
// Run as:  java -cp tools/uber-apk-signer.jar scripts/ApkSignV1.java <in.apk> <out.apk> <keystore.jks> <alias> <password>
import com.android.apksig.ApkSigner;
import java.io.File;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class ApkSignV1 {
    public static void main(String[] a) throws Exception {
        char[] pw = a[4].toCharArray();
        KeyStore ks = KeyStore.getInstance("JKS");
        try (FileInputStream f = new FileInputStream(a[2])) { ks.load(f, pw); }
        PrivateKey pk = (PrivateKey) ks.getKey(a[3], pw);
        List<X509Certificate> chain = new ArrayList<>();
        for (Certificate c : ks.getCertificateChain(a[3])) chain.add((X509Certificate) c);
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("VAULTBLU", pk, chain).build();
        new ApkSigner.Builder(Collections.singletonList(sc))
            .setInputApk(new File(a[0])).setOutputApk(new File(a[1])).setMinSdkVersion(24)
            .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false)
            .build().sign();
        System.out.println("signed v1+v2+v3: " + a[1]);
    }
}
