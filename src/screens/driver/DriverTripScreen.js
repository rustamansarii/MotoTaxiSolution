import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS } from '../../theme/colors';
import { RADIUS, SPACING } from '../../theme/spacing';
import { TYPOGRAPHY } from '../../theme/typography';
import { RidesRouteMap } from '../../components/navigation';
import CustomButton from '../../components/CustomButton';
import Icon from '../../components/Icon';
import QRCodePayment from '../../components/payment/QRCodePayment';
import AdaptiveSplitView from '../../components/AdaptiveSplitView';
import CustomAlertPopup from '../../components/CustomAlertPopup';
import { useTranslation } from 'react-i18next';
import { useResponsive, responsiveFont } from '../../utils/responsive';
import { formatCurrency } from '../../utils/formatters';
import { CURRENCY_SYMBOL, APP_CURRENCY } from '../../config/currencyConfig';
import {
  driverCompleteTrip,
  sendDriverLocationUpdate,
  clearActionNotices,
  driverGetPaymentInfo,
  driverGetPaymentQR,
  driverPay,
  clearPaymentReceivedNotice,
} from '../../redux/features/driver/driverSlice';
import {
  getCurrentLocation,
  watchLocation,
  clearLocationWatch,
} from '../../utils/locationService';
import {
  resolveDropCoordinates,
} from '../../utils/coordinateResolver';
import { getVehicleIconName } from '../../utils/vehicleAssets';

export const DriverTripScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { isSplitLayout, isFoldableOrTablet, insets, width } = useResponsive();
  const dispatch = useDispatch();

  const {
    rideStatus,
    actionError,
    actionLoading,
    activeRide,
    rideCancelledNotice,
    distanceRemainingKm,
    etaMin,
    lastLocationAck,
    currentLocation,
    paymentInfo,
    paymentReceivedNotice,
    paymentError,
    qrCode,
    qrPayload,
    paymentQr,
  } = useSelector((state) => state.driver);
  const authUser = useSelector((state) => state.auth?.user);

  const rideId =
    route.params?.ride_id ||
    route.params?.tripId ||
    activeRide?.ride_id ||
    1;
  const extractString = (val, fallback = '') => {
    if (typeof val === 'string' && val.trim()) return val;
    if (val && typeof val === 'object') {
      return val.address || val.display_name || val.name || val.shortAddress || fallback;
    }
    return fallback;
  };

  const pickup = useMemo(() => {
    return extractString(
      route.params?.pickup || activeRide?.pickup_address || activeRide?.pickup,
      'Pickup Location'
    );
  }, [route.params?.pickup, activeRide?.pickup_address, activeRide?.pickup]);

  const destination = useMemo(() => {
    return extractString(
      route.params?.destination ||
        activeRide?.drop_address ||
        activeRide?.destination_address ||
        activeRide?.drop ||
        activeRide?.destination,
      'Destination'
    );
  }, [
    route.params?.destination,
    activeRide?.drop_address,
    activeRide?.destination_address,
    activeRide?.drop,
    activeRide?.destination,
  ]);

  const passengerName = useMemo(() => {
    const raw =
      route.params?.passengerName ||
      activeRide?.rider_name ||
      activeRide?.passengerName ||
      activeRide?.rider;
    if (typeof raw === 'string' && raw.trim()) return raw;
    if (raw && typeof raw === 'object') {
      return raw.name || raw.full_name || 'Rider';
    }
    return 'Rider';
  }, [route.params?.passengerName, activeRide?.rider_name, activeRide?.passengerName, activeRide?.rider]);
  const estimatedFare =
    route.params?.estimatedFare ??
    activeRide?.driver_payout ??
    activeRide?.fare ??
    28.5;
  const currency =
    route.params?.currency ||
    activeRide?.currency ||
    APP_CURRENCY;
  const tripDistance =
    route.params?.tripDistance ||
    route.params?.distance ||
    (activeRide?.distance_km !== undefined
      ? `${activeRide.distance_km} km`
      : '16.4 mi');
  const distance = tripDistance;
  const rawVehicleType =
    route.params?.vehicle_type ||
    route.params?.vehicleType ||
    route.params?.ride?.vehicle_type ||
    activeRide?.vehicle_type ||
    activeRide?.vehicleType ||
    'CAR';
  const vehicleType = String(rawVehicleType).trim().toUpperCase();
  const vehicleIcon = getVehicleIconName(vehicleType);

  const pickupCoords = useMemo(() => {
    if (route.params?.pickupCoordinates && route.params.pickupCoordinates.length === 2) {
      return [Number(route.params.pickupCoordinates[0]), Number(route.params.pickupCoordinates[1])];
    }
    const pLon =
      route.params?.pickup_lon ??
      activeRide?.pickup_lon ??
      activeRide?.pickup_longitude;
    const pLat =
      route.params?.pickup_lat ??
      activeRide?.pickup_lat ??
      activeRide?.pickup_latitude;
    if (pLon && pLat) {
      return [Number(pLon), Number(pLat)];
    }
    return [76.7835809, 30.6948328];
  }, [
    route.params?.pickupCoordinates,
    route.params?.pickup_lon,
    route.params?.pickup_lat,
    activeRide?.pickup_lon,
    activeRide?.pickup_lat,
    activeRide?.pickup_longitude,
    activeRide?.pickup_latitude,
  ]);

  const dropCoords = useMemo(() => {
    return resolveDropCoordinates(route.params, activeRide, destination);
  }, [
    route.params,
    activeRide,
    destination,
  ]);

  const numDistanceKm = useMemo(() => {
    const raw = route.params?.distance_km ?? activeRide?.distance_km;
    if (raw !== undefined && raw !== null) return Number(raw);
    const parsed = parseFloat(String(distance).replace(/[^\d.]/g, ''));
    return !isNaN(parsed) && parsed > 0 ? parsed : 2.5;
  }, [route.params, activeRide, distance]);

  // Live driver position: tracks GPS and Redux location updates while ON_TRIP
  const [driverCoords, setDriverCoords] = useState(() => {
    if (route.params?.driverCoordinates && route.params.driverCoordinates.length === 2) {
      return [Number(route.params.driverCoordinates[0]), Number(route.params.driverCoordinates[1])];
    }
    const ackLat = lastLocationAck?.lat ?? currentLocation?.lat;
    const ackLng = lastLocationAck?.lng ?? currentLocation?.lng;
    if (ackLat && ackLng) {
      return [Number(ackLng), Number(ackLat)];
    }
    return pickupCoords;
  });

  // Keep driver position synced when Redux location updates
  useEffect(() => {
    const lat = lastLocationAck?.lat ?? currentLocation?.lat;
    const lng = lastLocationAck?.lng ?? currentLocation?.lng;
    if (lat && lng) {
      const numLng = Number(lng);
      const numLat = Number(lat);
      setDriverCoords((prev) => {
        if (
          prev &&
          Math.abs(prev[0] - numLng) < 0.00002 &&
          Math.abs(prev[1] - numLat) < 0.00002
        ) {
          return prev;
        }
        return [numLng, numLat];
      });
    }
  }, [lastLocationAck, currentLocation]);

  // Continuous GPS tracking
  useEffect(() => {
    let watchId = null;
    let isMounted = true;

    getCurrentLocation()
      .then((loc) => {
        if (isMounted && loc?.longitude && loc?.latitude) {
          setDriverCoords([loc.longitude, loc.latitude]);
          dispatch(sendDriverLocationUpdate({ lat: loc.latitude, lng: loc.longitude }));
        }
      })
      .catch((err) => console.warn('[DriverTrip] Initial GPS failed:', err));

    watchLocation(
      (loc) => {
        if (isMounted && loc?.longitude && loc?.latitude) {
          setDriverCoords((prev) => {
            if (prev) {
              const distMoved = Math.hypot(prev[0] - loc.longitude, prev[1] - loc.latitude);
              if (distMoved < 0.00004) return prev; // Filter GPS micro-jitter (< ~4m)
            }
            return [loc.longitude, loc.latitude];
          });
        }
      },
      (err) => console.warn('[DriverTrip] Location watch error:', err)
    ).then((id) => {
      watchId = id;
    });

    return () => {
      isMounted = false;
      if (watchId !== null) {
        clearLocationWatch(watchId);
      }
    };
  }, [dispatch]);

  // Periodic location heartbeat every 10 seconds while on trip
  useEffect(() => {
    const pushInterval = setInterval(() => {
      const lat = driverCoords[1] || pickupCoords[1];
      const lng = driverCoords[0] || pickupCoords[0];
      dispatch(sendDriverLocationUpdate({ lat, lng }));
    }, 10000);

    return () => clearInterval(pushInterval);
  }, [dispatch, driverCoords, pickupCoords]);

  const hasNavigatedRef = useRef(false);

  const [alertState, setAlertState] = useState({
    visible: false,
    type: 'info',
    title: '',
    message: '',
    confirmText: 'OK',
    onConfirm: null,
  });

  const showAlert = useCallback(
    ({ type = 'info', title = '', message = '', confirmText = 'OK', onConfirm = null }) => {
      setAlertState({
        visible: true,
        type,
        title,
        message,
        confirmText,
        onConfirm,
      });
    },
    []
  );

  const closeAlert = useCallback(() => {
    setAlertState((prev) => {
      const cb = prev.onConfirm;
      if (cb) {
        cb();
      }
      return { ...prev, visible: false, onConfirm: null };
    });
  }, []);

  // Listen for rider cancelling trip
  useEffect(() => {
    if (rideCancelledNotice) {
      const noticeRideId = rideCancelledNotice.ride_id || rideCancelledNotice.id;
      if (!noticeRideId || String(noticeRideId) === String(rideId)) {
        showAlert({
          type: 'warning',
          title: 'Ride Cancelled',
          message: 'The rider has cancelled this ride.',
          confirmText: 'OK',
          onConfirm: () => {
            dispatch(clearActionNotices());
            navigation.navigate('DriverTabs', { screen: 'DriverHome' });
          },
        });
      } else {
        dispatch(clearActionNotices());
      }
    }
  }, [rideCancelledNotice, rideId, dispatch, navigation, showAlert]);

  const navigateToCompleted = useCallback(() => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;
    navigation.replace('DriverTripCompleted', {
      ride_id: rideId,
      pickup,
      destination,
      passengerName,
      fare: estimatedFare,
      currency,
      distance: displayDistance || distance,
      duration: etaMin ? `${etaMin} mins` : '12 mins',
      vehicleType,
      vehicle_type: vehicleType,
    });
  }, [
    rideId,
    pickup,
    destination,
    passengerName,
    estimatedFare,
    currency,
    displayDistance,
    distance,
    etaMin,
    vehicleType,
    navigation,
  ]);

  // Listen for complete_trip_success from server
  useEffect(() => {
    if (rideStatus === 'completed') {
      navigateToCompleted();
    }
  }, [rideStatus, navigateToCompleted]);

  useEffect(() => {
    if (actionError) {
      showAlert({
        type: 'error',
        title: 'Trip Notice',
        message: actionError,
        confirmText: 'OK',
        onConfirm: () => {
          dispatch(clearActionNotices());
        },
      });
    }
  }, [actionError, dispatch, showAlert]);

  const [showQRModal, setShowQRModal] = useState(false);

  // Request payment info and trigger get_payment_qr and pay for MOBILE_MONEY on mount / ride start
  useEffect(() => {
    if (rideId) {
      dispatch(driverGetPaymentInfo({ rideId }));
      console.log(`[DriverTripScreen] 📱 Requesting QR code via get_payment_qr for ride #${rideId}`);
      dispatch(driverGetPaymentQR({ rideId }));
      dispatch(
        driverPay({
          ride_id: Number(rideId),
          method: 'MOBILE_MONEY',
        })
      );
    }
  }, [rideId, dispatch]);

  // Listen for rider completing payment
  useEffect(() => {
    if (paymentReceivedNotice) {
      const noticeRideId = paymentReceivedNotice.ride_id || paymentReceivedNotice.id;
      if (!noticeRideId || String(noticeRideId) === String(rideId)) {
        const method = paymentReceivedNotice.method || 'Digital';
        const amountVal = paymentReceivedNotice.amount
          ? formatCurrency(paymentReceivedNotice.amount, currency === 'USD' ? CURRENCY_SYMBOL : (currency || CURRENCY_SYMBOL))
          : '';
        const riderPhone = paymentReceivedNotice.rider_number
          ? `\nRider Phone: ${paymentReceivedNotice.rider_number}`
          : '';

        showAlert({
          type: 'success',
          title: 'Payment Received!',
          message: `Payment of ${amountVal} received via ${method}.${riderPhone}\nYou can now complete the trip.`,
          confirmText: 'OK',
          onConfirm: () => {
            dispatch(clearPaymentReceivedNotice());
          },
        });
      }
    }
  }, [paymentReceivedNotice, rideId, currency, dispatch, showAlert]);

  useEffect(() => {
    if (paymentError) {
      showAlert({
        type: 'warning',
        title: 'Payment Notice',
        message: paymentError,
        confirmText: 'OK',
      });
    }
  }, [paymentError, showAlert]);

  const isPaidTrip = paymentInfo?.payment_status === 'PAID';

  const canComplete = isPaidTrip;

  const handleEndTrip = () => {
    if (isPaidTrip) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }
    navigation.navigate('PaymentMethod', {
      ride_id: rideId,
      rideId,
      tripId: rideId,
      pickup,
      destination,
      passengerName,
      fare: estimatedFare,
      totalFare: estimatedFare,
      amount: estimatedFare,
      currency,
      distance: displayDistance || distance,
      duration: etaMin ? `${etaMin} mins` : '12 mins',
      vehicleType,
      vehicle_type: vehicleType,
      isDriver: true,
      paymentMethod: 'qr',
      driverPhone:
        authUser?.phone_number ||
        authUser?.phone ||
        activeRide?.driver?.phone_number ||
        paymentInfo?.driver_phone ||
        '+2379876543214',
      driverName:
        authUser?.full_name ||
        (authUser?.first_name ? `${authUser.first_name} ${authUser.last_name || ''}`.trim() : null) ||
        paymentInfo?.driver_name ||
        'Driver Partner',
    });
  };

  const displayEta = useMemo(() => {
    const min = etaMin ?? lastLocationAck?.eta_min;
    if (min !== undefined && min !== null) {
      return `${min} ${t('navigation.min')}`;
    }
    return `12 ${t('navigation.min')}`;
  }, [etaMin, lastLocationAck, t]);

  const displayDistance = useMemo(() => {
    const dist = distanceRemainingKm ?? lastLocationAck?.distance_remaining_km;
    if (dist !== undefined && dist !== null) {
      if (dist < 1) {
        const meters = Math.round(dist * 1000);
        return `${Math.max(10, meters)} m`;
      }
      return `${dist.toFixed(1)} km`;
    }
    if (route.params?.distance_km) {
      return `${Number(route.params.distance_km).toFixed(1)} km`;
    }
    return tripDistance;
  }, [distanceRemainingKm, lastLocationAck, route.params, tripDistance]);

  const initialTripDistanceRef = useRef(
    distanceRemainingKm !== null && distanceRemainingKm !== undefined
      ? Number(distanceRemainingKm)
      : (numDistanceKm > 0 && numDistanceKm < 50 ? numDistanceKm : 2.5)
  );

  const mapPane = useMemo(() => (
    <View style={styles.mapArea}>
      <RidesRouteMap
        pickupCoords={pickupCoords}
        dropCoords={dropCoords}
        driverCoords={driverCoords}
        pickupLabel={pickup || 'Pick-up'}
        destinationLabel={destination || 'Drop-off'}
        distanceKm={initialTripDistanceRef.current || 2.5}
        isDriverEnRoute={true}
        isOnTrip={true}
        vehicleType={vehicleType || 'CAR'}
        focusOnStart={true}
        style={{ flex: 1, width: '100%', height: '100%' }}
      />
    </View>
  ), [pickupCoords, dropCoords, driverCoords, pickup, destination, vehicleType]);

  const tripPane = (
    <View
      style={[
        styles.bottomCard,
        isSplitLayout && styles.sideCard,
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
        bounces={true}
        contentContainerStyle={[
          styles.tripPaneScrollContent,
          {
            paddingBottom: Math.max(insets.bottom + SPACING.xl, 40),
          },
        ]}
      >
        <View style={styles.fareEtaRow}>
          <View>
            <Text style={styles.fareLabel}>{t('driver.tripEarnings')}</Text>
            <Text style={styles.fareAmount}>{formatCurrency(estimatedFare, currency === 'USD' ? CURRENCY_SYMBOL : (currency || CURRENCY_SYMBOL))}</Text>
          </View>

          <View style={styles.etaBadge}>
            <Text style={styles.etaVal}>{displayEta}</Text>
            <Text style={styles.etaDist}>{displayDistance}</Text>
          </View>
        </View>

        {/* Route Pick & Drop Card */}
        <View style={styles.routeCard}>
          <View style={styles.routeTimeline}>
            <View style={styles.pickupDot} />
            <View style={styles.routeLine} />
            <View style={styles.dropSquare} />
          </View>
          <View style={styles.routeAddresses}>
            <View style={styles.addressBlock}>
              <Text style={styles.addressLabel}>{t('rider.pickupLocation', 'PICKUP')}</Text>
              <Text numberOfLines={1} style={styles.addressText}>
                {pickup}
              </Text>
            </View>
            <View style={[styles.addressBlock, { marginTop: SPACING.sm }]}>
              <Text style={styles.addressLabel}>{t('rider.dropoffLocation', 'DROPOFF')}</Text>
              <Text numberOfLines={1} style={styles.addressText}>
                {destination}
              </Text>
            </View>
          </View>
        </View>

        {/* Passenger Mini row */}
        <View style={styles.passengerBar}>
          <View style={styles.passengerAvatar}>
            <Text style={styles.initials}>{passengerName.charAt(0)}</Text>
          </View>
          <Text style={styles.passengerName}>{passengerName}</Text>
          <View style={styles.comfortBadge}>
            <Icon
              name={vehicleIcon}
              size={13}
              color={COLORS.primaryDark}
              style={{ marginRight: 4 }}
            />
            <Text style={styles.comfortText}>{vehicleType || 'Moto Taxi'}</Text>
          </View>
        </View>

        {/* Payment & QR Status Card */}
        <View style={styles.paymentCard}>
          <View style={styles.paymentCardLeft}>
            <View style={styles.paymentStatusRow}>
              <View
                style={[
                  styles.paymentStatusDot,
                  {
                    backgroundColor: isPaidTrip
                      ? COLORS.success
                      : COLORS.warning,
                  },
                ]}
              />
              <Text style={styles.paymentStatusLabel}>
                {isPaidTrip ? 'Payment Confirmed' : 'Payment Pending'}
              </Text>
            </View>
           
          </View>

          
          {!isPaidTrip ? (
            <View style={styles.paymentCardRightRow}>
              <TouchableOpacity
                style={styles.qrButton}
                activeOpacity={0.8}
                onPress={() => {
                  setShowQRModal(true);
                  if (rideId) {
                    dispatch(driverGetPaymentQR({ rideId }));
                  }
                }}
              >
                <Icon name="qr-code" size={16} color={COLORS.primaryDark} />
                <Text style={styles.qrButtonText}>Show QR</Text>
              </TouchableOpacity>
              <View style={[styles.paidCheckBadge, styles.pendingCheckBadge]}>
                <Icon name="time" size={14} color="#D97706" />
                <Text style={[styles.paidCheckBadgeText, styles.pendingCheckBadgeText]}>PENDING</Text>
              </View>
            </View>
          ) : (
            <View style={styles.paidCheckBadge}>
              <Icon name="checkmark-circle" size={16} color="#059669" />
              <Text style={styles.paidCheckBadgeText}>PAID</Text>
            </View>
          )}
        </View>

        {/* End Trip Button */}
        <CustomButton
          title={
            canComplete
              ? t('driver.completeTrip').toUpperCase()
              : `${t('driver.completeTrip').toUpperCase()}`
          }
          onPress={handleEndTrip}
          loading={actionLoading}
          variant={canComplete ? 'primary' : 'secondary'}
          icon="check"
          iconPosition="right"
          style={styles.endTripBtn}
        />
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      {/* Navigation Header */}
      <View
        style={[
          styles.navHeader,
          {
            top: Math.max(insets.top + 10, 30),
            maxWidth: isFoldableOrTablet ? 540 : width - 32,
            alignSelf: 'center',
          },
        ]}
      >
        <View style={styles.turnIcon}>
          <Icon name={vehicleIcon} size={22} color={COLORS.white} />
        </View>
        <View style={styles.turnDetails}>
          <Text style={styles.turnDistance}>
            {displayDistance} • {displayEta}
          </Text>
          <Text numberOfLines={1} style={styles.turnInstruction}>
            {t('navigation.navigatingTo', 'Navigating to')} {destination}
          </Text>
        </View>
      </View>

      <AdaptiveSplitView
        primaryPane={mapPane}
        secondaryPane={tripPane}
        primaryRatio={0.5}
      />

      {/* Driver QR Code Modal */}
      <Modal
        visible={showQRModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowQRModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Icon name="qr-code" size={20} color={COLORS.primaryDark} style={{ marginRight: 8 }} />
                <Text style={styles.modalTitle}>Receive Payment</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowQRModal(false)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="close" size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <QRCodePayment
                isDriver={true}
                qrStatus={isPaidTrip ? 'success' : 'pending'}
                paymentStatus={paymentInfo?.payment_status || 'PENDING'}
                paymentQr={paymentQr}
                qrPayload={
                  qrCode ||
                  qrPayload ||
                  paymentInfo?.qr_payload ||
                  paymentInfo?.qr_code ||
                  ''
                }
                amount={paymentInfo?.amount || estimatedFare}
                currency={paymentInfo?.currency || currency}
                onCheckStatus={() => {
                  if (rideId) {
                    dispatch(driverGetPaymentInfo({ rideId }));
                    dispatch(driverGetPaymentQR({ rideId }));
                  }
                }}
                onRequestQRCode={() => {
                  if (rideId) {
                    dispatch(driverGetPaymentQR({ rideId }));
                    dispatch(
                      driverPay({
                        ride_id: Number(rideId),
                        method: 'MOBILE_MONEY',
                      })
                    );
                  }
                }}
              />
            </ScrollView>

            <CustomButton
              title="Close"
              onPress={() => setShowQRModal(false)}
              variant="secondary"
              style={{ marginTop: SPACING.md }}
            />
          </View>
        </View>
      </Modal>

      {/* Custom Alert Popup (replaces Alert.alert) */}
      <CustomAlertPopup
        visible={alertState.visible}
        type={alertState.type}
        title={alertState.title}
        message={alertState.message}
        confirmText={alertState.confirmText}
        onConfirm={closeAlert}
        onClose={closeAlert}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  navHeader: {
    position: 'absolute',
    top: 50,
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 10,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.large,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 6,
  },
  turnIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.secondPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  turnDetails: {
    flex: 1,
  },
  turnDistance: {
    ...TYPOGRAPHY.caption,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  turnInstruction: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  speedGauge: {
    backgroundColor: COLORS.inputBg,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.small,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  speedNum: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '800',
    color: COLORS.text,
  },
  speedLimit: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(9),
    fontWeight: '700',
    color: COLORS.warning,
  },
  mapArea: {
    flex: 1,
  },
  bottomCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.extraLarge,
    borderTopRightRadius: RADIUS.extraLarge,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  tripPaneScrollContent: {
    flexGrow: 1,
    paddingTop: SPACING.xs,
  },
  sideCard: {
    height: '100%',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderLeftWidth: 1,
    borderTopWidth: 0,
    justifyContent: 'center',
  },
  fareEtaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  fareLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.textLight,
    textTransform: 'uppercase',
  },
  fareAmount: {
    ...TYPOGRAPHY.h2,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  etaBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.round,
    alignItems: 'flex-end',
  },
  etaVal: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  etaDist: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textLight,
    fontSize: responsiveFont(10),
  },
  routeCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.inputBg,
    padding: SPACING.md,
    borderRadius: RADIUS.large,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  routeTimeline: {
    alignItems: 'center',
    width: 20,
    marginRight: SPACING.sm,
    paddingVertical: 4,
  },
  pickupDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primaryDark,
  },
  routeLine: {
    width: 2,
    flex: 1,
    minHeight: 22,
    backgroundColor: COLORS.border,
    marginVertical: 3,
  },
  dropSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: COLORS.secondPrimary,
  },
  routeAddresses: {
    flex: 1,
  },
  addressBlock: {
    justifyContent: 'center',
  },
  addressLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '800',
    color: COLORS.textLight,
    fontSize: responsiveFont(10),
    letterSpacing: 0.5,
  },
  addressText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  passengerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  passengerAvatar: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.secondPrimaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  initials: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.secondPrimaryDark,
  },
  passengerName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  comfortBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.small,
    flexDirection: 'row',
    alignItems: 'center',
  },
  comfortText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.primaryDark,
    fontSize: responsiveFont(11),
  },
  endTripBtn: {
    width: '100%',
  },
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.inputBg,
    borderRadius: RADIUS.large,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  paymentCardLeft: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  paymentCardRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paymentStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  paymentStatusLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
  },
  paymentSubtext: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textLight,
    marginTop: 2,
  },
  qrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.round,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  qrButtonText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginLeft: 4,
  },
  paidCheckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.round,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  paidCheckBadgeText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '800',
    color: '#065F46',
    marginLeft: 4,
    fontSize: responsiveFont(11),
  },
  pendingCheckBadge: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  pendingCheckBadgeText: {
    color: '#B45309',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.extraLarge,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitle: {
    ...TYPOGRAPHY.h3,
    fontWeight: '800',
    color: COLORS.text,
  },
  modalCloseBtn: {
    padding: SPACING.xs,
  },
  modalScrollContent: {
    alignItems: 'center',
  },
});

export default DriverTripScreen;
