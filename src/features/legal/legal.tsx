import { useState } from 'react';
import { Text, View } from 'react-native';
import { openURL } from 'expo-linking';
import { router } from 'expo-router';
import {
  legalReady, legalSections, legalTitles, legalUpdated, type LegalDoc,
} from '@/domain/legal';
import { Card, closePage, ErrorText, LinkText, Page } from '@/components/shared';
import { useTheme } from '@/state/theme';

const operator = {
  name: process.env.EXPO_PUBLIC_LEGAL_NAME,
  contact: process.env.EXPO_PUBLIC_LEGAL_CONTACT,
};

export function Legal({
  doc,
  close = closePage,
  open = (next) => router.replace(`/${next}`),
}: {
  doc: LegalDoc;
  close?: () => void;
  open?: (doc: LegalDoc) => void;
}) {
  const { s } = useTheme();
  const [message, show] = useState('');
  const other = doc === 'termos' ? 'privacidade' : 'termos';
  return (
    <Page key={doc} title={legalTitles[doc]} back={close}>
      <Text style={s.muted}>Atualizado em {legalUpdated}</Text>
      {!legalReady(operator) && (
        <Card>
          <Text style={s.label}>Versão preliminar</Text>
          <Text style={s.muted}>
            O responsável por esta instalação ainda precisa informar nome e contato.
          </Text>
        </Card>
      )}
      {legalSections(doc, operator).map((section) => (
        <View key={section.title} style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={[s.title, { fontSize: 18 }]}>{section.title}</Text>
          {section.text.map((text) => (
            <Text key={text} style={[s.muted, { fontSize: 15, lineHeight: 22 }]}>{text}</Text>
          ))}
          {section.links?.map(([label, url]) => (
            <LinkText
              key={url}
              label={label}
              press={() => void openURL(url).catch(() => show('Não foi possível abrir ' + url))}
            />
          ))}
        </View>
      ))}
      <ErrorText text={message} />
      <LinkText label={'Ler ' + legalTitles[other]} press={() => open(other)} />
    </Page>
  );
}
export function LegalLinks({ open }: { open: (doc: LegalDoc) => void }) {
  const { s } = useTheme();
  return (
    <View style={[s.spread, { flexWrap: 'wrap' }]}>
      <LinkText label="Política de Privacidade" press={() => open('privacidade')} />
      <LinkText label="Termos de Uso" press={() => open('termos')} />
    </View>
  );
}
