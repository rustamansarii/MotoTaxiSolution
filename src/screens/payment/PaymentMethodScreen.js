import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  Alert,
  TouchableOpacity,
  Keyboard,
} from 'react-native';
import { useKeyboardSafe } from '../../components/keyboard/KeyboardContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS } from '../../theme/colors';
import { RADIUS, SPACING } from '../../theme/spacing';
import { TYPOGRAPHY } from '../../theme/typography';
import Header from '../../components/Header';
import Icon from '../../components/Icon';
import { useResponsive, responsiveFont } from '../../utils/responsive';
import { formatCurrency } from '../../utils/formatters';
import { CURRENCY_SYMBOL, APP_CURRENCY } from '../../config/currencyConfig';
import {
  PaymentMethodSelector,
  CardPaymentForm,
  QRCodePayment,
  MobileMoneyForm,
  CashPayment,
  PaymentButton,
  PaymentStatus,
} from '../../components/payment';
import {
  riderGetPaymentInfo,
  riderGetPaymentQR,
  riderPay,
  clearPaymentState,
} from '../../redux/features/rider/riderSlice';
import {
  driverGetPaymentInfo,
  driverGetPaymentQR,
  driverCompleteTrip,
  driverPay,
} from '../../redux/features/driver/driverSlice';

export const PaymentMethodScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { insets } = useResponsive();
  const keyboard = useKeyboardSafe();

  const isDriver = route.params?.isDriver ?? false;

  // Fine-grained Redux Selectors to avoid re-rendering on unrelated state updates (e.g. GPS locations)
  const riderPaymentInfo = useSelector((state) => state.rider?.paymentInfo);
  const riderPaymentStatus = useSelector((state) => state.rider?.paymentStatus); // 'idle' | 'loading' | 'success' | 'failed'
  const riderPaymentPaid = useSelector((state) => state.rider?.paymentPaid);
  const riderPaymentError = useSelector((state) => state.rider?.paymentError);
  const riderTripStatus = useSelector((state) => state.rider?.tripStatus);
  const riderCompletedTrip = useSelector((state) => state.rider?.completedTrip);
  const riderActiveRideId = useSelector((state) => state.rider?.activeRideId);
  const riderPaymentQr = useSelector((state) => state.rider?.paymentQr);
  const riderQrCode = useSelector((state) => state.rider?.qrCode);
  const riderQrPayload = useSelector((state) => state.rider?.qrPayload);

  const driverPaymentInfo = useSelector((state) => state.driver?.paymentInfo);
  const driverPaymentReceived = useSelector((state) => state.driver?.paymentReceivedNotice);
  const driverRideStatus = useSelector((state) => state.driver?.rideStatus);
  const driverActiveRide = useSelector((state) => state.driver?.activeRide);
  const driverPaymentQr = useSelector((state) => state.driver?.paymentQr);
  const driverQrCode = useSelector((state) => state.driver?.qrCode);
  const driverQrPayload = useSelector((state) => state.driver?.qrPayload);

  const authUser = useSelector((state) => state.auth?.user);

  const paymentQr = isDriver ? driverPaymentQr : riderPaymentQr;

  // Resolved trip parameters
  const rideId =
    route.params?.ride_id ||
    route.params?.rideId ||
    route.params?.tripId ||
    (isDriver ? driverActiveRide?.ride_id : riderActiveRideId) ||
    69;

  const paymentInfo = isDriver ? driverPaymentInfo : riderPaymentInfo;

  const totalFare =
    paymentInfo?.amount ??
    route.params?.fare ??
    route.params?.totalFare ??
    route.params?.amount ??
    468.26;

  const currency = paymentInfo?.currency || route.params?.currency || APP_CURRENCY;
  const pickup = route.params?.pickup || 'Pickup Location';
  const destination = route.params?.destination || 'Destination';
  const passengerName =
    route.params?.passengerName ||
    route.params?.riderName ||
    riderPaymentInfo?.rider_phone ||
    'Passenger';
  const distance = route.params?.distance || '5.2 km';
  const duration = route.params?.duration || '14 mins';
  const vehicleType = route.params?.vehicleType || 'CAR';

  // Driver details
  const driverPhone =
    paymentInfo?.driver_phone ||
    route.params?.driverPhone ||
    route.params?.driver_phone ||
    authUser?.phone_number ||
    authUser?.phone ||
    '+2379876543214';

  const driverName =
    paymentInfo?.driver_name ||
    route.params?.driverName ||
    route.params?.driver_name ||
    authUser?.full_name ||
    (authUser?.first_name ? `${authUser.first_name} ${authUser.last_name || ''}`.trim() : null) ||
    'Driver Partner';

  // Payment method selection:
  // For Driver: "qr" | "mobile_money" | "cash" (No card)
  // For Rider: "qr" | "mobile_money" | "card" (No cash)
  const [paymentMethod, setPaymentMethod] = useState(() => {
    if (route.params?.paymentMethod) return route.params.paymentMethod;
    return 'qr'; // Default to QR code for both rider and driver
  });

  useEffect(() => {
    if (isDriver && paymentMethod === 'card') {
      setPaymentMethod('cash');
    }
    if (!isDriver && paymentMethod === 'cash') {
      setPaymentMethod('qr');
    }
  }, [isDriver, paymentMethod]);

  // Form states with realistic demo card data
  const [cardData, setCardData] = useState({
    cardNumber: '4242 4242 4242 4242',
    cardHolder: 'JOHN DOE',
    expiry: '12/28',
    cvv: '123',
  });

  const [qrPayload, setQrPayload] = useState('');
  const [mobileData, setMobileData] = useState({
    riderNumber: authUser?.phone || authUser?.phone_number || '',
    amount: String(totalFare),
  });

  const [cashNote, setCashNote] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const scrollViewRef = useRef(null);

  // Auto-scroll input into clean, user-friendly view above custom keyboard
  const scrollToInput = useCallback((inputId) => {
    const isMomo = inputId === 'momo_rider_number';
    const isCard = inputId?.startsWith('payment_card_');

    if (isMomo) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 40);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    } else if (isCard) {
      if (
        inputId === 'payment_card_cvv' ||
        inputId === 'payment_card_expiry'
      ) {
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 40);
      } else {
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: 160, animated: true });
        }, 40);
      }
    }
  }, []);

  useEffect(() => {
    if (keyboard?.keyboardVisible && keyboard?.activeInputId) {
      scrollToInput(keyboard.activeInputId);
    }
  }, [keyboard?.keyboardVisible, keyboard?.activeInputId, scrollToInput]);

  // 1. Fetch payment info and QR code over WebSocket on mount (runs once per rideId)
  const initialFetchDoneRef = useRef(false);
  useEffect(() => {
    if (rideId && !initialFetchDoneRef.current) {
      initialFetchDoneRef.current = true;
      if (isDriver) {
        dispatch(driverGetPaymentInfo({ rideId }));
        dispatch(driverGetPaymentQR({ rideId }));
      } else {
        dispatch(riderGetPaymentInfo({ rideId }));
        dispatch(riderGetPaymentQR({ rideId }));
      }
    }
  }, [rideId, isDriver, dispatch]);

  // Clean up payment state ONLY when unmounting the screen
  useEffect(() => {
    return () => {
      if (!isDriver) {
        dispatch(clearPaymentState());
      }
    };
  }, [dispatch, isDriver]);

  // 2. Pre-fill demo card when received from backend
  useEffect(() => {
    if (riderPaymentInfo?.demo_card) {
      const dc = riderPaymentInfo.demo_card;
      setCardData({
        cardNumber: dc.number || '4242 4242 4242 4242',
        cardHolder: dc.name || 'JOHN DOE',
        expiry: dc.expiry || '12/28',
        cvv: dc.cvv || '123',
      });
    }
  }, [riderPaymentInfo]);

  // 3. Keep mobile amount synchronized with fare
  useEffect(() => {
    if (totalFare) {
      setMobileData((prev) => ({
        ...prev,
        amount: String(totalFare),
      }));
    }
  }, [totalFare]);

  // 4. Automatically navigate to rating when ride completes
  useEffect(() => {
    if (!isDriver && (riderTripStatus === 'completed' || riderCompletedTrip)) {
      navigation.replace('Rating', {
        ride_id: rideId,
        totalFare: riderCompletedTrip?.final_fare || totalFare,
        currency,
      });
    }
  }, [riderTripStatus, riderCompletedTrip, rideId, totalFare, currency, isDriver, navigation]);

  // 5. If driver completes trip, navigate to DriverTripCompleted
  useEffect(() => {
    if (isDriver && driverRideStatus === 'completed') {
      navigation.replace('DriverTripCompleted', {
        ride_id: rideId,
        pickup,
        destination,
        passengerName,
        fare: totalFare,
        currency,
        distance,
        duration,
        vehicleType,
      });
    }
  }, [driverRideStatus, isDriver, rideId, pickup, destination, passengerName, totalFare, currency, distance, duration, vehicleType, navigation]);

  const formattedAmount = formatCurrency(
    totalFare,
    currency === 'USD' ? CURRENCY_SYMBOL : (currency === 'INR' ? '₹' : (currency || CURRENCY_SYMBOL))
  );

  const handleSelectMethod = useCallback((methodId) => {
    Keyboard.dismiss();
    setPaymentMethod(methodId);
    setFormErrors({});
  }, []);

  // ---------------- Submissions via WebSocket ----------------
  const handleSubmitCard = () => {
    if (isDriver) return;

    if (!cardData.cardNumber.trim()) {
      setFormErrors({ cardNumber: 'Card number is required' });
      return;
    }
    if (!cardData.cvv.trim()) {
      setFormErrors({ cvv: 'CVV is required' });
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'CARD',
        card_number: cardData.cardNumber,
        card_name: cardData.cardHolder,
        expiry: cardData.expiry,
        cvv: cardData.cvv,
      })
    );
  };

  const handleSubmitQR = () => {
    if (isDriver) {
      if (paymentInfo?.payment_status === 'PAID') {
        dispatch(driverCompleteTrip({ rideId }));
      } else {
        dispatch(driverGetPaymentInfo({ rideId }));
        dispatch(driverGetPaymentQR({ rideId }));
      }
      return;
    }

    if (!riderQrCode && !riderPaymentQr) {
      dispatch(
        riderPay({
          ride_id: Number(rideId),
          method: 'MOBILE_MONEY',
        })
      );
    }
    dispatch(riderGetPaymentQR({ rideId }));
    dispatch(riderGetPaymentInfo({ rideId }));
  };

  const handleSubmitMobileMoney = () => {
    if (isDriver) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }

    if (!mobileData.riderNumber.trim()) {
      setFormErrors({ riderNumber: 'Please enter your mobile phone number' });
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'MOBILE_MONEY',
        rider_number: mobileData.riderNumber.trim(),
        amount: String(totalFare),
      })
    );
  };

  const handleConfirmCash = () => {
    if (isDriver) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'CASH',
      })
    );
  };

  const handlePrimaryPaymentAction = () => {
    if (riderPaymentStatus === 'loading') return;

    switch (paymentMethod) {
      case 'card':
        handleSubmitCard();
        break;
      case 'qr':
        handleSubmitQR();
        break;
      case 'mobile_money':
        handleSubmitMobileMoney();
        break;
      case 'cash':
        handleConfirmCash();
        break;
    }
  };

  const actionButtonProps = useMemo(() => {
    const isPaid = paymentInfo?.payment_status === 'PAID';

    if (isDriver) {
      if (isPaid) {
        return {
          title: 'Done - Complete Ride',
          amount: formattedAmount,
          icon: 'checkmark-circle',
          variant: 'success',
          disabled: false,
        };
      }

      if (paymentMethod === 'qr') {
        return {
          title: 'Check Payment Status (PENDING)',
          amount: formattedAmount,
          icon: 'refresh',
          variant: 'primary',
          disabled: false,
        };
      }

      if (paymentMethod === 'cash') {
        return {
          title: 'Confirm Cash & Complete Ride',
          amount: formattedAmount,
          icon: 'cash',
          variant: 'success',
          disabled: false,
        };
      }

      return {
        title: 'Check Status / Complete Ride',
        amount: formattedAmount,
        icon: 'checkmark-circle',
        variant: 'primary',
        disabled: false,
      };
    }

    if (riderPaymentPaid || riderPaymentInfo?.payment_status === 'PAID') {
      return {
        title: 'Payment Completed',
        amount: formattedAmount,
        icon: 'checkmark-circle',
        variant: 'success',
        disabled: true,
      };
    }

    switch (paymentMethod) {
      case 'card':
        return {
          title: `Pay with Card`,
          amount: formattedAmount,
          icon: 'card',
          variant: 'primary',
          disabled: false,
        };
      case 'qr':
        return {
          title: 'Check Payment Status',
          amount: formattedAmount,
          icon: 'refresh',
          variant: 'primary',
          disabled: false,
        };
      case 'mobile_money':
        return {
          title: 'Pay via Mobile Money',
          amount: formattedAmount,
          icon: 'phone-portrait',
          variant: 'success',
          disabled: true,
        };
      case 'cash':
        return {
          title: 'Select Cash Payment',
          amount: formattedAmount,
          icon: 'cash',
          variant: 'secondary',
          disabled: false,
        };
      default:
        return {
          title: `Pay Now`,
          amount: formattedAmount,
          icon: 'card',
          variant: 'primary',
          disabled: false,
        };
    }
  }, [
    paymentMethod,
    formattedAmount,
    isDriver,
    riderPaymentPaid,
    riderPaymentInfo?.payment_status,
    paymentInfo?.payment_status,
  ]);

  // Demo QR Auto-scanner helper
  const handleAutoScanDriverQR = () => {
    // If backend provided driver qr_payload in state or mock string
    const simulatedPayload =
      driverPaymentInfo?.qr_payload ||
      `eyJyaWRlX2lkIjo${rideId}LCJhbW91bnQiOiR7dG90YWxGYXJlfX0:DEMO_UPI_KEY`;

    setQrPayload(simulatedPayload);
    Alert.alert('QR Scanned!', 'Driver QR payload captured successfully. Tap "Pay with QR Code" to proceed.');
  };

  const formContent = (
    <View style={styles.formContentContainer}>
      {/* Fare Summary Card */}
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={() => {
          Keyboard.dismiss();
          keyboard?.hideKeyboard?.();
        }}
        style={styles.summaryCard}
      >
        <View style={styles.summaryTopRow}>
          <View style={styles.passengerCol}>
            <Text style={styles.summaryLabel}>
              {isDriver ? 'COLLECT FARE' : 'TRIP FARE'}
            </Text>
            <Text style={styles.passengerText}>
              {passengerName} • Ride #{rideId}
            </Text>
          </View>
          <View style={styles.amountCol}>
            <Text style={styles.fareAmount}>{formattedAmount}</Text>
          </View>
        </View>

        {/* Route Details */}
        <View style={styles.routeBox}>
          <View style={styles.routeRow}>
            <View style={styles.pickupDot} />
            <Text numberOfLines={1} style={styles.routeAddress}>
              {pickup}
            </Text>
          </View>
          <View style={styles.routeLine} />
          <View style={styles.routeRow}>
            <View style={styles.dropSquare} />
            <Text numberOfLines={1} style={styles.routeAddress}>
              {destination}
            </Text>
          </View>
        </View>

        <View style={styles.tripMetaRow}>
          <View style={styles.metaItem}>
            <Icon name="speedometer" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{distance}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="time" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{duration}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="car" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{vehicleType}</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Selectable Payment Methods */}
      <PaymentMethodSelector
        selectedMethod={paymentMethod}
        onSelectMethod={handleSelectMethod}
        disabled={riderPaymentStatus === 'loading'}
        isDriver={isDriver}
      />

      {/* Method 1: CARD (Rider Only) */}
      {!isDriver && paymentMethod === 'card' && (
        <CardPaymentForm
          cardData={cardData}
          onChangeCardData={setCardData}
          errors={formErrors}
          disabled={riderPaymentStatus === 'loading'}
        />
      )}

      {/* Method 2: QR CODE */}
      {paymentMethod === 'qr' && (
        <QRCodePayment
          amount={totalFare}
          currency={currency}
          qrStatus={
            isDriver
              ? paymentInfo?.payment_status === 'PAID'
                ? 'success'
                : 'pending'
              : riderPaymentPaid || riderPaymentInfo?.payment_status === 'PAID'
                ? 'success'
                : riderPaymentStatus === 'failed'
                ? 'failed'
                : 'pending'
          }
          paymentStatus={paymentInfo?.payment_status || 'PENDING'}
          paymentQr={paymentQr}
          qrPayload={
            isDriver
              ? driverQrCode ||
                driverQrPayload ||
                driverPaymentInfo?.qr_code ||
                driverPaymentInfo?.qr_payload ||
                driverPaymentInfo?.qr ||
                driverPaymentInfo?.data?.qr_code ||
                qrPayload ||
                ''
              : riderQrCode ||
                riderQrPayload ||
                riderPaymentInfo?.qr_code ||
                riderPaymentInfo?.qr_payload ||
                qrPayload ||
                ''
          }
          onChangeQrPayload={setQrPayload}
          isDriver={isDriver}
          onScanDemo={handleAutoScanDriverQR}
          onCheckStatus={() => {
            if (isDriver) {
              dispatch(driverGetPaymentInfo({ rideId }));
              dispatch(driverGetPaymentQR({ rideId }));
            } else {
              dispatch(riderGetPaymentInfo({ rideId }));
              dispatch(riderGetPaymentQR({ rideId }));
            }
          }}
          onRequestQRCode={() => {
            if (isDriver) {
              dispatch(driverGetPaymentQR({ rideId }));
              dispatch(
                driverPay({
                  ride_id: Number(rideId),
                  method: 'MOBILE_MONEY',
                })
              );
            } else {
              dispatch(riderGetPaymentQR({ rideId }));
              dispatch(
                riderPay({
                  ride_id: Number(rideId),
                  method: 'MOBILE_MONEY',
                })
              );
            }
          }}
          disabled={riderPaymentStatus === 'loading'}
          error={riderPaymentError}
        />
      )}

      {/* Method 3: MOBILE MONEY */}
      {paymentMethod === 'mobile_money' && (
        <MobileMoneyForm
          amount={totalFare}
          currency={currency}
          driverPhone={driverPhone}
          driverName={driverName}
          isDriver={isDriver}
          riderNumber={mobileData.riderNumber}
          onChangeRiderNumber={(val) => {
            setMobileData((prev) => ({ ...prev, riderNumber: val }));
            setFormErrors({});
          }}
          onFocusRiderNumber={() => {
            scrollToInput('momo_rider_number');
          }}
          onSwitchToQR={() => setPaymentMethod('qr')}
          status={
            isDriver
              ? driverPaymentReceived || paymentInfo?.payment_status === 'PAID'
                ? 'success'
                : 'idle'
              : riderPaymentStatus === 'success'
              ? 'success'
              : 'idle'
          }
          disabled={riderPaymentStatus === 'loading'}
          error={formErrors.riderNumber || riderPaymentError}
        />
      )}

      {/* Method 4: CASH (Driver Only) */}
      {isDriver && paymentMethod === 'cash' && (
        <CashPayment
          amount={totalFare}
          currency={currency}
          note={cashNote}
          onChangeNote={setCashNote}
          isDriver={isDriver}
          status={driverRideStatus === 'completed' ? 'success' : 'idle'}
          disabled={riderPaymentStatus === 'loading'}
        />
      )}

      {/* Action Submit Button */}
      <View style={styles.btnWrapper}>
        <PaymentButton
          title={actionButtonProps.title}
          amount={actionButtonProps.amount}
          icon={actionButtonProps.icon}
          variant={actionButtonProps.variant}
          loading={riderPaymentStatus === 'loading'}
          disabled={actionButtonProps.disabled}
          onPress={handlePrimaryPaymentAction}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <Header
        title={isDriver ? 'Collect Payment' : 'Payment Method'}
        showBack={true}
        onBackPress={() => {
          if (riderPaymentStatus === 'loading') return;
          navigation.goBack();
        }}
      />

      <View style={styles.keyboardContainer}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Math.max(insets.bottom + 12, 24),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          delaysContentTouches={false}
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={() => {
            Keyboard.dismiss();
            keyboard?.hideKeyboard?.();
          }}
        >
          <View style={{ flex: 1 }}>{formContent}</View>
        </ScrollView>
      </View>

      {/* Real-time Status Modal for Rider */}
      <PaymentStatus
        visible={
          !isDriver &&
          ((riderPaymentStatus === 'success' && riderPaymentPaid) ||
            riderPaymentStatus === 'failed')
        }
        status={riderPaymentStatus === 'loading' ? 'processing' : riderPaymentStatus}
        paid={riderPaymentPaid}
        method={paymentMethod}
        amount={totalFare}
        currency={currency}
        transactionId={`RIDE_${rideId}_${Date.now()}`}
        errorMessage={riderPaymentError}
        isDriver={false}
        onClose={() => {
          if (riderPaymentStatus !== 'success' && !riderPaymentPaid) {
            dispatch(clearPaymentState());
          }
          if (riderPaymentStatus === 'success' && navigation.canGoBack()) {
            navigation.goBack();
          }
        }}
        onPrimaryAction={() => {
          if (riderTripStatus === 'completed' || riderCompletedTrip) {
            dispatch(clearPaymentState());
            navigation.replace('Rating', {
              ride_id: rideId,
              totalFare,
              currency,
            });
          } else if (navigation.canGoBack()) {
            navigation.goBack();
          }
        }}
        onRetry={() => {
          dispatch(clearPaymentState());
          handlePrimaryPaymentAction();
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    // paddingBottom:100
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  formContentContainer: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.large,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  passengerCol: {
    flex: 1,
  },
  summaryLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(10),
    fontWeight: '800',
    color: COLORS.textLight,
    letterSpacing: 0.8,
  },
  passengerText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  fareAmount: {
    ...TYPOGRAPHY.h2,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  routeBox: {
    backgroundColor: COLORS.inputBg,
    borderRadius: RADIUS.medium,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginRight: SPACING.sm,
  },
  dropSquare: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: COLORS.danger,
    marginRight: SPACING.sm,
  },
  routeLine: {
    width: 1.5,
    height: 10,
    backgroundColor: COLORS.border,
    marginLeft: 3,
    marginVertical: 2,
  },
  routeAddress: {
    flex: 1,
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '600',
  },
  tripMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  btnWrapper: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
});

export default PaymentMethodScreen;