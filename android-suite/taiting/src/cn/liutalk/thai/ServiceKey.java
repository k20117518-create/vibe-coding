package cn.liutalk.thai;

import android.content.*;
import android.security.keystore.*;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

/** Each service has a separate preferences file and Keystore entry. */
final class ServiceKey {
    private final String alias;
    private final SharedPreferences prefs;
    ServiceKey(Context ctx,String store,String alias){
        prefs=ctx.getSharedPreferences(store,Context.MODE_PRIVATE);
        this.alias=alias;
    }
    boolean ready(){return prefs.contains("encrypted");}
    void clear(){prefs.edit().clear().apply();}

    private SecretKey key() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(alias)) return (SecretKey)ks.getKey(alias,null);
        KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    void save(String secret) throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,key());
        byte[] encrypted=c.doFinal(secret.getBytes(StandardCharsets.UTF_8));
        prefs.edit().putString("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP))
                .putString("encrypted",Base64.encodeToString(encrypted,Base64.NO_WRAP)).apply();
    }
    String secret() throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),0)));
        return new String(c.doFinal(Base64.decode(prefs.getString("encrypted",""),0)),StandardCharsets.UTF_8);
    }

}
