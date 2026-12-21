import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { C, ui } from '../theme';
import { INTERACTIONS } from '../health';

import { KVKK } from '../kvkk';

const SECTIONS = [
  ['Sağlık uyarısı', `GearGrid bir öneri aracıdır, tıbbi tavsiye değildir. Doktoruna danış. Uygulamada ${INTERACTIONS} spor-sağlık eşleşmesi tanımlıdır.`],
  ['Verilerin ve gizlilik', 'Misafir modunda veriler yalnızca bu cihazda kalır. Google ile girişte gezilerin ve profilin hesabına kaydedilir. Kan grubu ve hastalık bilgileri yalnızca açık rıza verirsen kaydedilir; rızanı Sağlık sekmesinden geri çekebilirsin.'],
  ['Google hesabı', "Şifren GearGrid'e gelmez; uygulama adını, e-postanı ve profil fotoğrafını görür. Takvim izni verirsen yalnızca uygulamanın oluşturduğu takvime erişir."],
  ['Veri kaynakları', 'Open-Meteo (hava, polen, hava kalitesi), Wikipedia (gezilecek yerler), Google Takvim (aktarma).'],
];

export default function LegalTab({ app }) {
  const google = !!(app.account && app.account.type === 'google');
  return (
    <View style={{ gap: 14 }}>
      <View style={ui.card}>
        {SECTIONS.map(([title, body]) => (
          <View key={title} style={{ gap: 4 }}>
            <Text style={ui.cardTitle}>{title}</Text>
            <Text style={ui.muted}>{body}</Text>
          </View>
        ))}
      </View>
      <View style={ui.card}>
        <Text style={ui.cardTitle}>KVKK Aydınlatma Metni (taslak)</Text>
        {KVKK.map(([title, body]) => (
          <Text key={title} style={ui.muted}><Text style={{ fontWeight: '800' }}>{title}: </Text>{body}</Text>
        ))}
      </View>
      {google && (
        <View style={ui.card}>
          <Text style={ui.cardTitle}>Unutulma hakkı</Text>
          <Text style={ui.muted}>Hesabından çıkarılırsın. 7 gün içinde tekrar giriş yapmazsan hesabın ve buluttaki verilerin kalıcı olarak silinir.</Text>
          <TouchableOpacity style={ui.ghostBtn} onPress={app.askForget} accessibilityRole="button">
            <Trash2 size={16} color={C.bad} /><Text style={[ui.ghostBtnText, { color: C.bad }]}>Hesabımı sil</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
