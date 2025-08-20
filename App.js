import React, {useEffect, useState, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  SafeAreaView,
  TextInput,
} from 'react-native';
import {NativeModules, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const App = () => {
  const [isEnabled, setIsEnabled] = useState(false);
  const [blockedCount, setBlockedCount] = useState(0);
  const [blockedPrefixes, setBlockedPrefixes] = useState([]);
  const [newPrefix, setNewPrefix] = useState('');
  const [blockedLog, setBlockedLog] = useState([]);
  const [todayBlockedCount, setTodayBlockedCount] = useState(0);
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    loadData();
    const sub = Platform.OS === 'android' ?
      NativeModules.DeviceEventManagerModule ? null : null : null;
    const receiver = globalThis.addEventListener ? null : null; // no-op placeholder
    const interval = setInterval(refreshBlockedLog, 4000); // periodic refresh fallback
    return () => {
      isMounted.current = false;
      clearInterval(interval);
    };
  }, []);

  const loadData = async () => {
    try {
      const enabled = await AsyncStorage.getItem('spamBlockingEnabled');
      const count = await AsyncStorage.getItem('blockedCount');
      const prefixes = await AsyncStorage.getItem('blockedPrefixes');
      
      setIsEnabled(enabled === 'true');
      setBlockedCount(parseInt(count) || 0);
      setBlockedPrefixes(prefixes ? JSON.parse(prefixes) : []);

      // Sync lists to native layer for OS-level blocking
      await syncToNative();

      if (
        Platform.OS === 'android' &&
        NativeModules.CallBlockerModule &&
        typeof NativeModules.CallBlockerModule.getBlockedLog === 'function'
      ) {
        const logJson = await NativeModules.CallBlockerModule.getBlockedLog();
        const parsed = JSON.parse(logJson || '[]');
        setBlockedLog(parsed);
        updateTodayBlockedCount(parsed);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const refreshBlockedLog = async () => {
    if (
      Platform.OS === 'android' &&
      NativeModules.CallBlockerModule &&
      typeof NativeModules.CallBlockerModule.getBlockedLog === 'function'
    ) {
      const logJson = await NativeModules.CallBlockerModule.getBlockedLog();
      const parsed = JSON.parse(logJson || '[]');
      if (isMounted.current) {
        setBlockedLog(parsed);
        updateTodayBlockedCount(parsed);
      }
      if (isMounted.current) {
        setBlockedLog(parsed);
        updateTodayBlockedCount(parsed);
      }
    }
  };

  const updateTodayBlockedCount = (log) => {
    const start = new Date();
    start.setHours(0,0,0,0);
    const count = (log || []).filter(e => e.timestamp >= start.getTime()).length;
    setTodayBlockedCount(count);
    AsyncStorage.setItem('blockedCount', String(count)).catch(()=>{});
  };

  const syncToNative = async () => {
    try {
      const prefixes = (await AsyncStorage.getItem('blockedPrefixes')) || '[]';
      const whitelist = (await AsyncStorage.getItem('whitelist')) || '[]';
      if (Platform.OS === 'android' && NativeModules.CallBlockerModule) {
        await NativeModules.CallBlockerModule.syncPrefixes(prefixes, whitelist);
      }
    } catch (e) {}
  };

  const toggleProtection = async () => {
    try {
      const newState = !isEnabled;
      await AsyncStorage.setItem('spamBlockingEnabled', newState.toString());
      setIsEnabled(newState);
      if (newState && Platform.OS === 'android' && NativeModules.CallBlockerModule) {
        await NativeModules.CallBlockerModule.requestCallScreeningRole();
      }
      
      Alert.alert(
        'Protection Status',
        newState ? '✅ Spam blocking enabled!' : '⚠️ Spam blocking disabled',
        [{text: 'OK'}]
      );
    } catch (error) {
      console.error('Error toggling protection:', error);
    }
  };

  const addPrefix = async () => {
    const prefix = newPrefix.trim();
    if (!prefix) {
      Alert.alert('Validation', 'Please enter a phone number prefix.');
      return;
    }
    try {
      const next = [
        ...blockedPrefixes,
        {prefix, dateAdded: new Date().toISOString()},
      ];
      await AsyncStorage.setItem('blockedPrefixes', JSON.stringify(next));
      setBlockedPrefixes(next);
      setNewPrefix('');
      await syncToNative();
      Alert.alert('Success', `Added prefix: ${prefix}`);
    } catch (error) {
      console.error('Error adding prefix:', error);
    }
  };

  const simulateBlock = async () => {
    try {
      const newCount = blockedCount + 1;
      await AsyncStorage.setItem('blockedCount', newCount.toString());
      setBlockedCount(newCount);
      
      Alert.alert('🚫 Call Blocked!', 'Spam call from +1-800-SPAM blocked successfully!');
    } catch (error) {
      console.error('Error simulating block:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2196F3" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🛡️ Spam Blocker</Text>
        <Text style={styles.headerSubtitle}>Your Digital Guardian</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Status Card */}
        <View style={[styles.card, styles.statusCard]}>
          <View style={styles.statusIcon}>
            <Text style={styles.statusEmoji}>
              {isEnabled ? '🛡️' : '⚠️'}
            </Text>
          </View>
          <Text style={styles.statusTitle}>
            {isEnabled ? 'Protection Active' : 'Protection Disabled'}
          </Text>
          <Text style={styles.statusDescription}>
            {isEnabled 
              ? 'Your device is protected from spam calls'
              : 'Enable protection to block spam calls'
            }
          </Text>
          <TouchableOpacity 
            style={[styles.toggleButton, isEnabled ? styles.enabledButton : styles.disabledButton]}
            onPress={toggleProtection}
          >
            <Text style={styles.toggleButtonText}>
              {isEnabled ? 'Disable Protection' : 'Enable Protection'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Statistics */}
        <View style={styles.statsRow}>
          <View style={[styles.card, styles.statCard]}>
            <Text style={styles.statNumber}>{todayBlockedCount}</Text>
            <Text style={styles.statLabel}>Blocked Today</Text>
          </View>
          <View style={[styles.card, styles.statCard]}>
            <Text style={styles.statNumber}>{blockedPrefixes.length}</Text>
            <Text style={styles.statLabel}>Blocked Prefixes</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quick Actions</Text>
          
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              placeholder="Enter prefix e.g. +1800"
              keyboardType="phone-pad"
              value={newPrefix}
              onChangeText={setNewPrefix}
            />
            <TouchableOpacity style={styles.addBtn} onPress={addPrefix}>
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity style={styles.actionButton} onPress={simulateBlock}>
            <Text style={styles.actionButtonIcon}>🚫</Text>
            <Text style={styles.actionButtonText}>Simulate Call Block</Text>
          </TouchableOpacity>
        </View>

        {/* Blocked Prefixes */}
        {blockedPrefixes.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Blocked Prefixes</Text>
            {blockedPrefixes.map((item, index) => (
              <View key={index} style={styles.prefixItem}>
                <Text style={styles.prefixText}>{item.prefix}</Text>
                <Text style={styles.prefixDate}>
                  Added: {new Date(item.dateAdded).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Blocked Calls Log */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recently Blocked</Text>
          {blockedLog.length === 0 ? (
            <Text style={styles.prefixDate}>No blocked calls yet. Tap Refresh after placing a test call.</Text>
          ) : (
            blockedLog
              .slice()
              .reverse()
              .slice(0, 10)
              .map((entry, idx) => (
                <View key={idx} style={styles.prefixItem}>
                  <Text style={styles.prefixText}>{entry.number}</Text>
                  <Text style={styles.prefixDate}>
                    {new Date(entry.timestamp).toLocaleString()}
                  </Text>
                </View>
              ))
          )}
          <View style={{flexDirection: 'row', gap: 12}}>
            <TouchableOpacity
              style={[styles.actionButton, {justifyContent: 'center', flex: 1}]}
              onPress={refreshBlockedLog}
            >
              <Text style={{textAlign: 'center'}}>Refresh Log</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, {justifyContent: 'center', flex: 1}]}
              onPress={async () => {
                if (Platform.OS === 'android' && NativeModules.CallBlockerModule) {
                  await NativeModules.CallBlockerModule.clearBlockedLog();
                  setBlockedLog([]);
                  updateTodayBlockedCount([]);
                }
              }}
            >
              <Text style={{textAlign: 'center'}}>Clear Log</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* App Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Features</Text>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>📞</Text>
            <Text style={styles.featureText}>Block calls by prefix</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>💬</Text>
            <Text style={styles.featureText}>SMS spam detection</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>📊</Text>
            <Text style={styles.featureText}>Detailed analytics</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>🔔</Text>
            <Text style={styles.featureText}>Real-time notifications</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'white',
    opacity: 0.8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusCard: {
    alignItems: 'center',
    padding: 24,
  },
  statusIcon: {
    marginBottom: 16,
  },
  statusEmoji: {
    fontSize: 48,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  statusDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  toggleButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    minWidth: 200,
  },
  enabledButton: {
    backgroundColor: '#4CAF50',
  },
  disabledButton: {
    backgroundColor: '#FF5722',
  },
  toggleButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 8,
  },
  actionButtonIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  actionButtonText: {
    fontSize: 16,
    flex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
  },
  addBtn: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 16,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  addBtnText: {
    color: 'white',
    fontWeight: 'bold',
  },
  prefixItem: {
    padding: 12,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 8,
  },
  prefixText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  prefixDate: {
    fontSize: 12,
    color: '#666',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureIcon: {
    fontSize: 20,
    marginRight: 12,
    width: 30,
  },
  featureText: {
    fontSize: 14,
    flex: 1,
  },
});

export default App;