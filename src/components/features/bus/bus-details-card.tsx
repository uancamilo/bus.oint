import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BusState, RouteDetail, RouteSummary } from '@/types/api';
import { formatDirection, formatEtaSubtext, formatEtaText } from '@/utils/geo';

export interface BusDetailsCardProps {
  bus: BusState | null;
  route: RouteSummary | null;
  routeDetail: RouteDetail | null;
  routeColor: string;
  isFollowing: boolean;
  isDarkMode: boolean;
  onToggleFollow: () => void;
  onClose: () => void;
}

export function BusDetailsCard({
  bus,
  route,
  routeDetail,
  routeColor,
  isFollowing,
  isDarkMode,
  onToggleFollow,
  onClose,
}: BusDetailsCardProps) {
  const insets = useSafeAreaInsets();
  const [showStops, setShowStops] = useState(false);

  const directionStops = useMemo(() => {
    if (!routeDetail?.stops.length || !bus) {
      return [];
    }
    const filtered = bus.direction
      ? routeDetail.stops.filter((stop) => stop.direction === bus.direction)
      : routeDetail.stops;
    return [...filtered].sort((a, b) => a.seq - b.seq);
  }, [bus, routeDetail]);

  const nextStopLabel = useMemo(() => {
    if (!bus?.nextStop) {
      return null;
    }
    const { id, seq } = bus.nextStop;
    const matched = routeDetail?.stops.find(
      (stop) => stop.id === id && (!bus.direction || stop.direction === bus.direction)
    );
    return matched?.address ?? `Parada ${seq}`;
  }, [bus, routeDetail]);

  if (!bus || !route) {
    return null;
  }

  const palette = isDarkMode ? DARK_PALETTE : LIGHT_PALETTE;
  const bottomOffset = Math.max(insets.bottom + 12, 16);
  const directionLabel = formatDirection(bus.direction);

  return (
    <View style={[styles.floatingContainer, { bottom: bottomOffset }]} pointerEvents="box-none">
      <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
        <View style={[styles.header, { borderBottomColor: palette.divider }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.routeBadge, { backgroundColor: routeColor }]}>
              <Text style={styles.routeBadgeText} numberOfLines={1}>
                {route.code}
              </Text>
            </View>

            <View style={styles.headerInfo}>
              <Text style={[styles.routeName, { color: palette.primaryText }]} numberOfLines={2}>
                {route.name}
              </Text>
              <Text
                style={[styles.routeSubtitle, { color: palette.secondaryText }]}
                numberOfLines={1}
              >
                {route.company} · {route.type}
              </Text>
              <View style={styles.badgesRow}>
                <View style={[styles.directionBadge, { backgroundColor: palette.surfaceBg }]}>
                  <Text style={[styles.directionText, { color: palette.primaryText }]}>
                    Sentido: {directionLabel}
                  </Text>
                </View>
                <View style={[styles.simulatedBadge, { backgroundColor: palette.surfaceBg }]}>
                  <Text style={[styles.simulatedText, { color: palette.mutedText }]}>
                    Bus simulado
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.closeBtn,
              { backgroundColor: palette.surfaceBg },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Cerrar tarjeta del bus"
          >
            <Ionicons name="close" size={20} color={palette.secondaryText} />
          </Pressable>
        </View>

        <View style={[styles.etaContainer, { backgroundColor: palette.surfaceBg }]}>
          <View style={styles.etaLeft}>
            <View style={[styles.pinIcon, { backgroundColor: `${routeColor}20` }]}>
              <Ionicons name="location-sharp" size={18} color={routeColor} />
            </View>
            <View style={styles.etaTextBlock}>
              <Text style={[styles.etaSublabel, { color: palette.mutedText }]}>PRÓXIMA PARADA</Text>
              <Text style={[styles.etaStopName, { color: palette.primaryText }]} numberOfLines={2}>
                {nextStopLabel ?? 'Sin paradas oficiales'}
              </Text>
            </View>
          </View>

          {bus.nextStop ? (
            <View style={styles.etaRight}>
              <Text style={[styles.etaPrimary, { color: palette.accent }]}>
                {formatEtaText(bus.nextStop.etaS, bus.nextStop.distanceM)}
              </Text>
              <Text style={[styles.etaSecondary, { color: palette.mutedText }]}>
                {formatEtaSubtext(bus.nextStop.etaS, bus.nextStop.distanceM)}
              </Text>
            </View>
          ) : null}
        </View>

        {directionStops.length > 0 ? (
          <View style={[styles.stopsSection, { backgroundColor: palette.surfaceBg }]}>
            <Pressable
              onPress={() => setShowStops((prev) => !prev)}
              style={({ pressed }) => [styles.stopsToggleBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Ver paradas del sentido actual"
            >
              <View style={styles.stopsToggleLeft}>
                <Ionicons name="git-commit-outline" size={17} color={palette.secondaryText} />
                <Text style={[styles.stopsToggleText, { color: palette.primaryText }]}>
                  Paradas {bus.direction ? `(${directionLabel})` : ''} · {directionStops.length}
                </Text>
              </View>
              <Ionicons
                name={showStops ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={palette.secondaryText}
              />
            </Pressable>

            {showStops ? (
              <ScrollView
                style={[styles.stopsListScroll, { borderTopColor: palette.divider }]}
                nestedScrollEnabled
              >
                {directionStops.map((stop) => {
                  const isNext = bus.nextStop?.id === stop.id && bus.nextStop?.seq === stop.seq;
                  const label = stop.address ?? `Parada ${stop.seq}`;

                  return (
                    <View
                      key={`${stop.direction}-${stop.seq}-${stop.id}`}
                      style={[
                        styles.stopItem,
                        isNext && { backgroundColor: `${routeColor}18`, borderRadius: 8 },
                      ]}
                    >
                      <View
                        style={[
                          styles.stopDot,
                          {
                            backgroundColor: isNext ? routeColor : palette.mutedText,
                          },
                        ]}
                      />
                      <Text
                        style={[styles.stopSeq, { color: isNext ? routeColor : palette.mutedText }]}
                      >
                        {stop.seq}
                      </Text>
                      <Text
                        style={[
                          styles.stopName,
                          { color: palette.primaryText },
                          isNext && styles.stopNameNext,
                        ]}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                      {isNext ? (
                        <Text style={[styles.nextTag, { color: routeColor }]}>Próxima</Text>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={onToggleFollow}
          style={({ pressed }) => [
            styles.followButton,
            { backgroundColor: isFollowing ? '#2563EB' : palette.followDefaultBg },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isFollowing ? 'Dejar de seguir bus' : 'Seguir bus'}
        >
          <Ionicons
            name={isFollowing ? 'eye' : 'navigate'}
            size={18}
            color={isFollowing ? '#FFFFFF' : palette.followDefaultText}
          />
          <Text
            style={[
              styles.followButtonText,
              { color: isFollowing ? '#FFFFFF' : palette.followDefaultText },
            ]}
          >
            {isFollowing ? 'Siguiendo bus' : 'Seguir bus'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const LIGHT_PALETTE = {
  cardBg: 'rgba(255, 255, 255, 0.97)',
  border: '#E5E7EB',
  divider: '#E5E7EB',
  surfaceBg: '#F3F4F6',
  primaryText: '#111827',
  secondaryText: '#4B5563',
  mutedText: '#6B7280',
  accent: '#2563EB',
  followDefaultBg: '#111827',
  followDefaultText: '#FFFFFF',
};

const DARK_PALETTE = {
  cardBg: 'rgba(24, 24, 27, 0.97)',
  border: '#27272A',
  divider: '#27272A',
  surfaceBg: '#27272A',
  primaryText: '#F9FAFB',
  secondaryText: '#D1D5DB',
  mutedText: '#9CA3AF',
  accent: '#60A5FA',
  followDefaultBg: '#F9FAFB',
  followDefaultText: '#111827',
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 100,
  },
  card: {
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  routeBadge: {
    minWidth: 48,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeBadgeText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  headerInfo: {
    flex: 1,
    gap: 2,
  },
  routeName: {
    fontSize: 15,
    fontWeight: '800',
  },
  routeSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  directionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  directionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  simulatedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  simulatedText: {
    fontSize: 11,
    fontWeight: '600',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    padding: 10,
    gap: 10,
  },
  etaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pinIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaTextBlock: {
    flex: 1,
    gap: 2,
  },
  etaSublabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  etaStopName: {
    fontSize: 13,
    fontWeight: '700',
  },
  etaRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  etaPrimary: {
    fontSize: 15,
    fontWeight: '900',
  },
  etaSecondary: {
    fontSize: 11,
    fontWeight: '600',
  },
  stopsSection: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stopsToggleBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
  },
  stopsToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopsToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stopsListScroll: {
    maxHeight: 140,
    borderTopWidth: 1,
    paddingTop: 6,
    marginBottom: 6,
  },
  stopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  stopDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stopSeq: {
    fontSize: 11,
    fontWeight: '800',
    minWidth: 20,
  },
  stopName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  stopNameNext: {
    fontWeight: '800',
  },
  nextTag: {
    fontSize: 11,
    fontWeight: '800',
  },
  followButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 16,
    gap: 8,
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.8,
  },
});
