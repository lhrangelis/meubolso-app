import { type ReactNode } from 'react';
import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  overdue,
  localTime,
  monthName,
  current,
  dateText,
  type Entry,
} from './domain/ledger';
import { s, color, Icon, categoryStyle } from './ui';
import { useLedger, useOptionalLedger } from './state/ledger';

export function Page({
  title,
  children,
  back = false,
  allowRefresh = false,
  accessPage = false,
  from,
}: {
  title?: string;
  children: ReactNode;
  back?: boolean;
  allowRefresh?: boolean;
  accessPage?: boolean;
  from?: string;
}) {
  const ledger = useOptionalLedger();
  const refreshable = allowRefresh && ledger?.privateMode && !ledger.locked;
  return (
    <SafeAreaView
      style={s.page}
      edges={
        back || accessPage
          ? ['top', 'left', 'right', 'bottom']
          : ['top', 'left', 'right']
      }
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            refreshable && Platform.OS !== 'web' ? (
              <RefreshControl
                refreshing={ledger.refreshing}
                onRefresh={() => void ledger.refresh()}
                colors={[color.brand]}
                tintColor={color.brand}
              />
            ) : undefined
          }
          contentContainerStyle={[
            s.wrap,
            accessPage && { paddingTop: 16, paddingBottom: 48, gap: 14 },
          ]}
        >
          {refreshable && ledger.refreshing && Platform.OS === 'web' && (
            <ActivityIndicator
              accessibilityLabel="Atualizando dados"
              color={color.brand}
            />
          )}
          {refreshable && ledger.refreshFailed && (
            <Text
              accessibilityRole="alert"
              style={[s.muted, { color: color.expense }]}
            >
              Não foi possível atualizar. Os dados anteriores continuam
              visíveis. Tente novamente.
            </Text>
          )}
          {ledger?.legacy && (
            <Text style={s.muted}>
              Banco na Fase 4.1 · Para salvar os novos recursos, aplique a
              quarta migração e atualize os dados.
            </Text>
          )}
          {title && (
            <View style={s.spread}>
              <View style={s.row}>
                {back && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Voltar"
                    onPress={closePage}
                    hitSlop={10}
                  >
                    <Icon name="back" />
                  </Pressable>
                )}
                <Text style={[s.title, { fontSize: 25 }]}>{title}</Text>
              </View>
              {!back && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar"
                  style={[s.square, { backgroundColor: color.brand }]}
                  onPress={() =>
                    router.push({
                      pathname: '/despesa',
                      params: from ? { from } : {},
                    })
                  }
                >
                  <Icon name="plus" tint="white" />
                </Pressable>
              )}
            </View>
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export const closePage = () =>
  router.canGoBack() ? router.back() : router.replace('/');
export function Card({ children }: { children: ReactNode }) {
  return <View style={[s.card, { padding: 17, gap: 14 }]}>{children}</View>;
}
export function LinkText({
  label,
  press,
  danger = false,
}: {
  label: string;
  press: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={press}
      hitSlop={6}
      style={{ paddingVertical: 5 }}
    >
      <Text style={[s.label, { color: danger ? color.expense : color.dark }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Choices({
  items,
  value,
  change,
  icons = false,
}: {
  icons?: boolean;
  items: readonly string[];
  value: string;
  change: (v: string) => void;
}) {
  const { tags } = useLedger();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
      {items.map((label) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityState={{ selected: label === value }}
          onPress={() => change(label)}
          style={{
            flexDirection: 'row',
            gap: 6,
            alignItems: 'center',
            ...(icons
              ? { flexBasis: '46%' as const, flexGrow: 1, minWidth: 126 }
              : {}),
            borderWidth: 1,
            borderColor: value === label ? color.brand : color.line,
            backgroundColor: value === label ? color.mint : 'white',
            paddingHorizontal: 11,
            paddingVertical: 11,
            borderRadius: 10,
          }}
        >
          {icons &&
            (tags.find((t) => t.name === label)?.icon ? (
              <Text
                style={{
                  color: tags.find((t) => t.name === label)?.tint || color.dark,
                }}
              >
                {tags.find((t) => t.name === label)?.icon}
              </Text>
            ) : (
              <Icon
                name={categoryStyle(label).name}
                size={17}
                tint={tags.find((t) => t.name === label)?.tint || color.dark}
              />
            ))}
          <Text
            style={{
              flexShrink: 1,
              fontSize: 13,
              fontWeight: '600',
              color: value === label ? color.dark : color.soft,
            }}
          >
            {icons && tags.find((t) => t.name === label)?.parent
              ? tags.find((t) => t.name === label)?.parent + ' › '
              : ''}
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function AccountPicker({
  id,
  change,
  all = false,
  exclude,
}: {
  id: string;
  change: (v: string) => void;
  all?: boolean;
  exclude?: string;
}) {
  const { accounts, name } = useLedger();
  const options = accounts.filter(
    (a) => a.id !== exclude && (all || !a.archived || a.id === id),
  );
  return (
    <Choices
      items={[
        ...(all ? ['Todas as contas'] : []),
        ...options.map((a) => a.name),
      ]}
      value={name(id) || 'Todas as contas'}
      change={(v) => change(options.find((a) => a.name === v)?.id ?? '')}
    />
  );
}
export function Period({
  future = false,
  month,
  change,
}: {
  month: number;
  future?: boolean | number;
  change: (n: number) => void;
}) {
  return (
    <View style={[s.spread, s.card, { paddingHorizontal: 4 }]}>
      {([-1, 0, 1] as const).map((dir) =>
        dir === 0 ? (
          <Text key="month" style={s.body}>
            {monthName(month)} de {Math.floor(month / 12)}
          </Text>
        ) : (
          <Pressable
            key={dir}
            accessibilityRole="button"
            accessibilityLabel={dir < 0 ? 'Mês anterior' : 'Próximo mês'}
            disabled={
              dir > 0 &&
              month >=
                current() +
                  (typeof future === 'number' ? future : future ? 12 : 0)
            }
            onPress={() => change(month + dir)}
            style={{
              padding: 12,
              opacity:
                dir > 0 &&
                month >=
                  current() +
                    (typeof future === 'number' ? future : future ? 12 : 0)
                  ? 0.25
                  : 1,
            }}
          >
            <Icon name={dir < 0 ? 'left' : 'right'} size={18} />
          </Pressable>
        ),
      )}
    </View>
  );
}
export function Input({
  label,
  value,
  change,
  placeholder,
  number = false,
}: {
  label: string;
  value: string;
  change: (t: string) => void;
  placeholder?: string;
  number?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={change}
        maxLength={60}
        style={[s.field, { padding: 13 }]}
        keyboardType={number ? 'decimal-pad' : 'default'}
        placeholderTextColor={color.soft}
        placeholder={placeholder ?? (number ? '0,00' : '')}
      />
    </View>
  );
}
export function ErrorText({ text }: { text: string }) {
  return text ? (
    <Text accessibilityRole="alert" style={{ color: color.expense }}>
      {text}
    </Text>
  ) : null;
}
export function Bar({
  ratio,
  tint = color.brand,
}: {
  ratio: number;
  tint?: string;
}) {
  return (
    <View
      style={{
        height: 9,
        backgroundColor: '#EDF0F3',
        borderRadius: 5,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: 9,
          borderRadius: 5,
          width: (Math.max(0, Math.min(1, ratio)) * 100 + '%') as `${number}%`,
          backgroundColor: tint,
        }}
      />
    </View>
  );
}
export function List({
  rows,
  account = '',
}: {
  rows: Entry[];
  account?: string;
}) {
  const { tags, amount, name } = useLedger();
  return (
    <View style={[s.card, { paddingHorizontal: 15 }]}>
      {!rows.length && (
        <Text style={[s.muted, { paddingVertical: 20 }]}>
          Nenhum lançamento encontrado.
        </Text>
      )}
      {rows.map((e, i) => {
        const expense = e.kind === 'Despesa',
          transfer = e.kind === 'Transferência';
        const tag = tags.find((t) => t.name === e.category);
        const icon = expense
          ? categoryStyle(e.category)
          : transfer
            ? { name: 'swap' as const, fg: '#3559A4', bg: '#E8EFFF' }
            : { name: 'in' as const, fg: color.dark, bg: color.mint };
        const sign = expense || (transfer && e.account === account) ? -1 : 1;
        return (
          <Pressable
            accessibilityRole="button"
            key={e.id}
            onPress={() =>
              router.push({ pathname: '/despesa', params: { id: e.id } })
            }
            style={[
              s.row,
              { flexWrap: 'wrap', paddingVertical: 15, gap: 10 },
              i > 0 && s.line,
            ]}
          >
            <View style={[s.square, { backgroundColor: icon.bg }]}>
              {!transfer && tag?.icon ? (
                <Text style={{ color: tag.tint || icon.fg }}>{tag.icon}</Text>
              ) : (
                <Icon name={icon.name} tint={tag?.tint || icon.fg} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 86, gap: 3 }}>
              <Text style={[s.body, { fontSize: 15 }]}>
                {e.title} {e.part}
              </Text>
              {e.pending && (
                <Text style={s.muted}>
                  {overdue(e) ? 'Em atraso' : 'Pendente'}
                  {e.bill ? ' · Fatura ' + dateText(localTime(e.bill)) : ''}
                </Text>
              )}
              <Text style={[s.muted, { fontSize: 12, lineHeight: 17 }]}>
                {dateText(e.at).slice(0, 5)} ·{' '}
                {transfer
                  ? name(e.account) + ' → ' + name(e.to)
                  : (expense || e.category !== 'Outros' ? e.category : e.kind) +
                    (account ? '' : ' · ' + name(e.account))}
              </Text>
            </View>
            <Text
              style={[
                s.amount,
                {
                  fontSize: 15,
                  marginLeft: 'auto',
                  color: expense
                    ? color.expense
                    : transfer
                      ? color.ink
                      : color.income,
                },
              ]}
            >
              {amount(sign * e.cents)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export const goStatement = (month: number, account = '', category = '') =>
  router.replace({
    pathname: '/extrato',
    params: { month: String(month), account, category },
  });

export function Appearance<T extends { icon?: string; tint?: string }>({
  value,
  change,
}: {
  value: T;
  change: (v: T) => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={s.label}>Símbolo e cor</Text>
      <Choices
        items={['▣', '◆', '★', '●', '▲', '♥', '$']}
        value={value.icon || '▣'}
        change={(icon) => change({ ...value, icon })}
      />
      <View style={s.row}>
        {['#145949', '#325BBA', '#B24435', '#8246AE', '#996000'].map((tint) => (
          <Pressable
            key={tint}
            accessibilityLabel={'Cor ' + tint}
            onPress={() => change({ ...value, tint })}
            style={{
              backgroundColor: tint,
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: 'white' }}>
              {(value.tint || '#145949') === tint ? '✓' : ''}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
