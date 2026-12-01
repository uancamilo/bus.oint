import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { API_URL } from '@/api/config';
import { getRouteColor, MAX_FOLLOWED_ROUTES } from '@/constants/map';
import type { RealtimeStatus, RouteSummary } from '@/types/api';
import { normalizeSearchText } from '@/utils/geo';

export interface FollowedRouteChip {
  route: RouteSummary;
  color: string;
}

export interface FloatingSearchProps {
  routes: readonly RouteSummary[];
  followedRoutes: readonly FollowedRouteChip[];
  loadingRoutes: boolean;
  routesError: string | null;
  wsStatus: RealtimeStatus;
  activeBusesCount: number;
  isDarkMode: boolean;
  onAddRoute: (route: RouteSummary) => void;
  onRemoveRoute: (routeId: string) => void;
  onRecenter: () => void;
  onRetryRoutes: () => void;
  onHeaderHeightChange?: (height: number) => void;
}

const MAX_VISIBLE_RESULTS = 30;

export function FloatingSearch({
  routes,
  followedRoutes,
  loadingRoutes,
  routesError,
  wsStatus,
  activeBusesCount,
  isDarkMode,
  onAddRoute,
  onRemoveRoute,
  onRecenter,
  onRetryRoutes,
  onHeaderHeightChange,
}: FloatingSearchProps) {
  const insets = useSafeAreaInsets();
  const [searchTerm, setSearchTerm] = useState('');

  const followedColorById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of followedRoutes) {
      map.set(item.route.id, item.color);
    }
    return map;
  }, [followedRoutes]);

  const isMaxReached = followedRoutes.length >= MAX_FOLLOWED_ROUTES;

  const filteredRoutes = useMemo(() => {
    const query = normalizeSearchText(searchTerm);
    if (!query) {
      return [];
    }

    const exactCode: RouteSummary[] = [];
    const prefixCode: RouteSummary[] = [];
    const otherMatches: RouteSummary[] = [];

    for (const route of routes) {
      const codeNorm = normalizeSearchText(route.code);
      const nameNorm = normalizeSearchText(route.name);
      if (codeNorm === query) {
        exactCode.push(route);
      } else if (codeNorm.startsWith(query)) {
        prefixCode.push(route);
      } else if (codeNorm.includes(query) || nameNorm.includes(query)) {
        otherMatches.push(route);
      }
    }

    return [...exactCode, ...prefixCode, ...otherMatches].slice(0, MAX_VISIBLE_RESULTS);
  }, [routes, searchTerm]);

  const handleOpenTripPlanner = (): void => {
    const demoUrl = `${API_URL}/demo`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.open(demoUrl, '_blank', 'noopener');
      }
      return;
    }
    void WebBrowser.openBrowserAsync(demoUrl);
  };

  const handlePickRoute = (route: RouteSummary): void => {
    if (followedColorById.has(route.id)) {
      onRemoveRoute(route.id);
      setSearchTerm('');
      return;
    }
    if (isMaxReached) {
      return;
    }
    onAddRoute(route);
    setSearchTerm('');
  };

  const palette = isDarkMode ? DARK_PALETTE : LIGHT_PALETTE;
  const topOffset = Math.max(insets.top + 8, 12);

  return (
    <View style={[styles.floatingContainer, { top: topOffset }]} pointerEvents="box-none">
      <View
        style={styles.topStack}
        pointerEvents="box-none"
        onLayout={(event) => {
          onHeaderHeightChange?.(topOffset + event.nativeEvent.layout.height);
        }}
      >
        <View
          style={[
            styles.searchCard,
            { backgroundColor: palette.cardBg, borderColor: palette.border },
          ]}
        >
          <View style={styles.inputRow}>
            <View style={[styles.logoBadge, { backgroundColor: palette.logoBg }]}>
              <FontAwesome5 name="bus-alt" size={16} color={palette.logoIcon} />
            </View>

            <View style={[styles.inputWrapper, { backgroundColor: palette.inputBg }]}>
              <Ionicons
                name="search"
                size={18}
                color={palette.mutedText}
                style={styles.searchIcon}
              />
              <TextInput
                style={[styles.textInput, { color: palette.primaryText }]}
                placeholder="Busca tu ruta: 190, Laureles…"
                placeholderTextColor={palette.mutedText}
                value={searchTerm}
                onChangeText={setSearchTerm}
                accessibilityLabel="Buscar ruta por código o nombre"
                returnKeyType="search"
                autoCorrect={false}
              />
              {searchTerm.length > 0 ? (
                <Pressable
                  onPress={() => setSearchTerm('')}
                  style={styles.iconActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <Ionicons name="close-circle" size={20} color={palette.mutedText} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={onRecenter}
              style={({ pressed }) => [
                styles.recenterBtn,
                { backgroundColor: palette.inputBg },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Recentrar mapa"
            >
              <Ionicons name="locate" size={20} color={palette.primaryText} />
            </Pressable>
          </View>

          {loadingRoutes ? (
            <View style={[styles.statusRow, { borderTopColor: palette.divider }]}>
              <ActivityIndicator size="small" color={palette.accent} />
              <Text style={[styles.statusText, { color: palette.secondaryText }]}>
                Cargando rutas de Medellín…
              </Text>
            </View>
          ) : routesError ? (
            <View style={[styles.statusRow, { borderTopColor: palette.divider }]}>
              <Text style={[styles.errorText, { color: palette.dangerText }]} numberOfLines={2}>
                {routesError}
              </Text>
              <Pressable
                onPress={onRetryRoutes}
                style={[styles.retryBtn, { backgroundColor: palette.inputBg }]}
                accessibilityRole="button"
              >
                <Text style={[styles.retryText, { color: palette.primaryText }]}>Reintentar</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={[styles.actionsRow, { borderTopColor: palette.divider }]}>
                {followedRoutes.length === 0 ? (
                  <Text
                    style={[styles.guideText, { color: palette.secondaryText }]}
                    numberOfLines={1}
                  >
                    Busca tu ruta: 190, Laureles…
                  </Text>
                ) : (
                  <View style={styles.liveSummary}>
                    <View style={[styles.liveIndicator, { backgroundColor: palette.liveBg }]}>
                      <View style={styles.liveDot} />
                      <Text style={[styles.liveText, { color: palette.liveText }]}>
                        {activeBusesCount} en vivo
                      </Text>
                    </View>
                    <Text style={[styles.routesCountText, { color: palette.mutedText }]}>
                      {followedRoutes.length}/{MAX_FOLLOWED_ROUTES} rutas
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={handleOpenTripPlanner}
                  style={({ pressed }) => [
                    styles.plannerBtn,
                    { backgroundColor: palette.plannerBg },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="link"
                  accessibilityLabel="Cómo llegar"
                >
                  <Ionicons name="map-outline" size={15} color={palette.plannerText} />
                  <Text style={[styles.plannerText, { color: palette.plannerText }]}>
                    Cómo llegar
                  </Text>
                </Pressable>
              </View>

              {followedRoutes.length > 0 ? (
                <View style={styles.chipsWrap}>
                  {followedRoutes.map(({ route, color }) => (
                    <View key={route.id} style={[styles.chip, { backgroundColor: color }]}>
                      <Text style={styles.chipCode} numberOfLines={1}>
                        {route.code}
                      </Text>
                      {!route.plannable ? (
                        <Text style={styles.chipNoStops} numberOfLines={1}>
                          sin paradas
                        </Text>
                      ) : null}
                      <Pressable
                        onPress={() => onRemoveRoute(route.id)}
                        style={({ pressed }) => [styles.chipRemoveBtn, pressed && styles.pressed]}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Quitar ruta ${route.code}`}
                      >
                        <Ionicons name="close" size={14} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>

        {wsStatus === 'reconnecting' ? (
          <View
            style={[
              styles.reconnectBanner,
              { backgroundColor: palette.warningBg, borderColor: palette.warningBorder },
            ]}
            accessibilityRole="alert"
          >
            <Ionicons name="cloud-offline-outline" size={16} color={palette.warningText} />
            <Text style={[styles.reconnectText, { color: palette.warningText }]}>
              Sin conexión con el servidor. Reintentando…
            </Text>
          </View>
        ) : null}
      </View>

      {searchTerm.trim().length > 0 ? (
        <View
          style={[
            styles.resultsCard,
            { backgroundColor: palette.cardBg, borderColor: palette.border },
          ]}
        >
          {isMaxReached ? (
            <Text style={[styles.maxHint, { color: palette.warningText }]}>
              Máximo {MAX_FOLLOWED_ROUTES} rutas seguidas. Quita una para agregar otra.
            </Text>
          ) : null}

          {filteredRoutes.length === 0 ? (
            <Text style={[styles.emptyResults, { color: palette.secondaryText }]}>
              No se encontraron rutas para &ldquo;{searchTerm.trim()}&rdquo;.
            </Text>
          ) : (
            <ScrollView
              style={styles.resultsScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
              {filteredRoutes.map((route) => {
                const followedColor = followedColorById.get(route.id);
                const isFollowed = followedColor !== undefined;
                const disabled = !isFollowed && isMaxReached;
                const color = followedColor ?? getRouteColor(route.id);

                return (
                  <Pressable
                    key={route.id}
                    onPress={() => handlePickRoute(route)}
                    disabled={disabled}
                    style={({ pressed }) => [
                      styles.resultItem,
                      { borderBottomColor: palette.divider },
                      disabled && styles.resultDisabled,
                      pressed && !disabled && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Ruta ${route.code} ${route.name}`}
                  >
                    <View style={[styles.routeBadgeSquare, { backgroundColor: color }]}>
                      <Text style={styles.routeBadgeSquareText} numberOfLines={1}>
                        {route.code}
                      </Text>
                    </View>

                    <View style={styles.resultInfo}>
                      <Text
                        style={[styles.routeNameText, { color: palette.primaryText }]}
                        numberOfLines={1}
                      >
                        {route.name}
                      </Text>
                      <View style={styles.resultMetaRow}>
                        <Text
                          style={[styles.routeCompanyText, { color: palette.secondaryText }]}
                          numberOfLines={1}
                        >
                          {route.company}
                        </Text>
                        {!route.plannable ? (
                          <View style={[styles.noStopsPill, { backgroundColor: palette.inputBg }]}>
                            <Text
                              style={[styles.noStopsPillText, { color: palette.secondaryText }]}
                            >
                              sin paradas oficiales
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {isFollowed ? (
                      <Ionicons name="checkmark-circle" size={20} color={color} />
                    ) : (
                      <Ionicons name="add-circle-outline" size={20} color={palette.mutedText} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}

const LIGHT_PALETTE = {
  cardBg: 'rgba(255, 255, 255, 0.97)',
  border: '#E5E7EB',
  divider: '#F3F4F6',
  logoBg: '#111827',
  logoIcon: '#FFFFFF',
  inputBg: '#F3F4F6',
  primaryText: '#111827',
  secondaryText: '#4B5563',
  mutedText: '#6B7280',
  accent: '#2563EB',
  liveBg: '#ECFDF5',
  liveText: '#047857',
  plannerBg: '#111827',
  plannerText: '#FFFFFF',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',
  warningText: '#92400E',
  dangerText: '#B91C1C',
};

const DARK_PALETTE = {
  cardBg: 'rgba(24, 24, 27, 0.96)',
  border: '#27272A',
  divider: '#27272A',
  logoBg: '#F4F4F5',
  logoIcon: '#111827',
  inputBg: '#27272A',
  primaryText: '#F9FAFB',
  secondaryText: '#D1D5DB',
  mutedText: '#9CA3AF',
  accent: '#60A5FA',
  liveBg: '#064E3B',
  liveText: '#6EE7B7',
  plannerBg: '#2563EB',
  plannerText: '#FFFFFF',
  warningBg: '#451A03',
  warningBorder: '#B45309',
  warningText: '#FDE68A',
  dangerText: '#FCA5A5',
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 100,
    gap: 8,
  },
  topStack: {
    gap: 8,
  },
  searchCard: {
    borderRadius: 20,
    padding: 10,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 4,
  },
  searchIcon: {
    marginRight: 6,
  },
  textInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    fontWeight: '500',
  },
  iconActionBtn: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recenterBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    minHeight: 44,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '500',
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    minHeight: 44,
  },
  liveSummary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routesCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  guideText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    height: 32,
    borderRadius: 10,
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '800',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingLeft: 10,
    paddingRight: 4,
    borderRadius: 11,
    gap: 4,
  },
  chipCode: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    maxWidth: 68,
  },
  chipNoStops: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 10,
    fontWeight: '600',
  },
  chipRemoveBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 11,
    borderRadius: 12,
    gap: 5,
  },
  plannerText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reconnectBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  reconnectText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  resultsCard: {
    borderRadius: 18,
    padding: 8,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 9,
    maxHeight: 280,
  },
  maxHint: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  emptyResults: {
    fontSize: 13,
    padding: 12,
    textAlign: 'center',
  },
  resultsScroll: {
    maxHeight: 240,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
  },
  resultDisabled: {
    opacity: 0.45,
  },
  routeBadgeSquare: {
    minWidth: 44,
    height: 36,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeBadgeSquareText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  resultInfo: {
    flex: 1,
    gap: 2,
  },
  routeNameText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resultMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  routeCompanyText: {
    fontSize: 11,
    fontWeight: '500',
  },
  noStopsPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  noStopsPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
