// Your profile picture, username, friends and social links.
import { useAlert } from '@/components/CustomAlert';
import IconButton from '@/components/IconButton';
import TextField from '@/components/profile/TextField';
import SkeletonCard from '@/components/SkeletonCard';
import { Text, useInk } from '@/components/Themed';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusButton from '@/components/ui/StatusButton';
import UserAvatar from '@/components/ui/UserAvatar';
import { analyticsService } from '@/lib/services/analytics';
import { supabase } from '@/lib/services/supabase';
import { userSyncService } from '@/lib/services/userSyncService';
import { surface } from '@/lib/ui/status';
import { layout } from '@/lib/ui/styles';
import { danger, radius, screenGutter, space, trend } from '@/lib/ui/tokens';
import { Friend, RemoteUser } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system/next';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import UserProfileModal from './UserProfileModal';

const AVATAR = 96;

interface SocialModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function SocialModal({ visible, onClose }: SocialModalProps) {
  const { showAlert } = useAlert();
  const ink = useInk();

  const [profilePictureUrl, setProfilePictureUrl] = useState<string | null>(null);
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);

  const [username, setUsername] = useState<string>('');
  const [editedUsername, setEditedUsername] = useState<string>('');
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<RemoteUser[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [addingFriendId, setAddingFriendId] = useState<string | null>(null);
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<RemoteUser | null>(null);
  const [showUserProfile, setShowUserProfile] = useState(false);

  const [instagramUsername, setInstagramUsername] = useState('');
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [discordUsername, setDiscordUsername] = useState('');
  const [isSavingSocials, setIsSavingSocials] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoadingFriends(true);
    try {
      let storedUsername = await analyticsService.getUsername();
      if (!storedUsername) {
        storedUsername = await analyticsService.generateDefaultUsername();
        await analyticsService.setUsername(storedUsername);
      }
      setUsername(storedUsername);
      setEditedUsername(storedUsername);

      const friendsList = await userSyncService.getFriends();
      setFriends(friendsList);

      const user = await userSyncService.getCurrentUser();
      if (user && supabase) {
        const { data: userData } = await supabase
          .from('users')
          .select('profile_picture_url, user_data')
          .eq('id', user.id)
          .single();
        if (userData?.profile_picture_url) {
          setProfilePictureUrl(userData.profile_picture_url);
        }
        if (userData?.user_data) {
          const data = userData.user_data as { instagram_username?: string; tiktok_username?: string; discord_username?: string };
          setInstagramUsername(data.instagram_username || '');
          setTiktokUsername(data.tiktok_username || '');
          setDiscordUsername(data.discord_username || '');
        }
      }

      userSyncService.syncUserCountry().catch(_err => {
        // Silently ignore country sync errors
      });
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoadingFriends(false);
    }
  }, []);

  const handlePickProfilePicture = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert({
          title: 'Photo access needed',
          message: 'Please allow access to your photo library to upload a profile picture.',
          type: 'warning',
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const imageUri = result.assets[0].uri;
      setIsUploadingPicture(true);

      const user = await userSyncService.getCurrentUser();
      if (!user || !supabase) {
        showAlert({ title: 'Could not load your profile', message: 'Please try again.', type: 'error' });
        setIsUploadingPicture(false);
        return;
      }

      const ext = imageUri.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${user.id}.${ext}`;

      const file = new File(imageUri);
      const base64 = await file.base64();

      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const { error: uploadError } = await supabase.storage
        .from('profile-pictures')
        .upload(fileName, bytes.buffer, {
          contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
          upsert: true,
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        showAlert({ title: 'Could not upload picture', message: 'Please try again.', type: 'error' });
        setIsUploadingPicture(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from('profile-pictures')
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl + `?t=${Date.now()}`; // Cache bust

      await supabase
        .from('users')
        .update({ profile_picture_url: publicUrl })
        .eq('id', user.id);

      setProfilePictureUrl(publicUrl);
      showAlert({ title: 'Picture updated', type: 'success' });
    } catch (error) {
      console.error('Error uploading profile picture:', error);
      showAlert({ title: 'Could not upload picture', message: 'Please try again.', type: 'error' });
    } finally {
      setIsUploadingPicture(false);
    }
  };

  useEffect(() => {
    if (visible) {
      loadData();
      setSearchQuery('');
      setSearchResults([]);
      setIsEditingUsername(false);
    }
  }, [visible, loadData]);

  const checkUsernameAvailability = useCallback(async (name: string) => {
    if (name === username) {
      setUsernameAvailable(true);
      setUsernameError(null);
      return;
    }
    setIsCheckingUsername(true);
    try {
      const error = await userSyncService.validateUsername(name);
      setUsernameAvailable(error === null);
      setUsernameError(error);
    } catch {
      setUsernameAvailable(null);
      setUsernameError('Error checking username');
    } finally {
      setIsCheckingUsername(false);
    }
  }, [username]);

  useEffect(() => {
    if (!isEditingUsername) return;
    const timeoutId = setTimeout(() => {
      if (editedUsername.trim()) {
        checkUsernameAvailability(editedUsername.trim());
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [editedUsername, checkUsernameAvailability, isEditingUsername]);

  const searchUsers = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const results = await userSyncService.searchUsers(query);
      const friendIds = new Set(friends.map(f => f.user.id));
      const filteredResults = results.filter(user => !friendIds.has(user.id));
      setSearchResults(filteredResults);
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      setIsSearching(false);
    }
  }, [friends]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery.trim()) {
        searchUsers(searchQuery.trim());
      } else {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, searchUsers]);

  const handleSaveUsername = async () => {
    const trimmedUsername = editedUsername.trim();
    if (trimmedUsername === username) {
      setIsEditingUsername(false);
      return;
    }
    const validationError = await userSyncService.validateUsername(trimmedUsername);
    if (validationError) {
      showAlert({ title: 'Choose another username', message: validationError, type: 'warning' });
      return;
    }
    setIsSavingUsername(true);
    try {
      await analyticsService.setUsername(trimmedUsername);
      const user = await userSyncService.syncUser(trimmedUsername);
      if (user) {
        setUsername(trimmedUsername);
        setIsEditingUsername(false);
        setUsernameError(null);
      } else {
        showAlert({ title: 'Could not save username', message: 'Please try again.', type: 'error' });
      }
    } catch (error) {
      console.error('Error saving username:', error);
      showAlert({ title: 'Could not save username', message: 'Please try again.', type: 'error' });
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleSaveSocialLinks = async () => {
    setIsSavingSocials(true);
    try {
      const user = await userSyncService.getCurrentUser();
      if (!user || !supabase) {
        showAlert({ title: 'Could not save links', message: 'Please try again.', type: 'error' });
        return;
      }

      const { data: currentData } = await supabase
        .from('users')
        .select('user_data')
        .eq('id', user.id)
        .single();

      const existingData = (currentData?.user_data || {}) as Record<string, unknown>;

      const updatedData = {
        ...existingData,
        instagram_username: instagramUsername.trim() || null,
        tiktok_username: tiktokUsername.trim() || null,
        discord_username: discordUsername.trim() || null,
      };

      await supabase
        .from('users')
        .update({ user_data: updatedData })
        .eq('id', user.id);

      showAlert({ title: 'Links saved', type: 'success' });
    } catch (error) {
      console.error('Error saving social links:', error);
      showAlert({ title: 'Could not save links', message: 'Please try again.', type: 'error' });
    } finally {
      setIsSavingSocials(false);
    }
  };

  const handleAddFriend = async (user: RemoteUser) => {
    setAddingFriendId(user.id);
    try {
      const success = await userSyncService.addFriend(user.id);
      if (success) {
        setFriends(prev => [...prev, {
          id: `temp_${Date.now()}`,
          user,
          created_at: new Date(),
        }]);
        setSearchResults(prev => prev.filter(u => u.id !== user.id));
        setSearchQuery('');
      } else {
        showAlert({ title: 'Could not add friend', message: 'Please try again.', type: 'error' });
      }
    } catch (error) {
      console.error('Error adding friend:', error);
      showAlert({ title: 'Could not add friend', message: 'Please try again.', type: 'error' });
    } finally {
      setAddingFriendId(null);
    }
  };

  const handleViewUserProfile = (user: RemoteUser) => {
    setSelectedUser(user);
    setShowUserProfile(true);
  };

  const handleRemoveFriend = (friend: Friend) => {
    showAlert({
      title: 'Remove friend?',
      message: `@${friend.user.username} will be removed from your friends.`,
      type: 'confirm',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setRemovingFriendId(friend.user.id);
            try {
              const success = await userSyncService.removeFriend(friend.user.id);
              if (success) {
                setFriends(prev => prev.filter(f => f.user.id !== friend.user.id));
              }
            } catch (error) {
              console.error('Error removing friend:', error);
            } finally {
              setRemovingFriendId(null);
            }
          },
        },
      ],
    });
  };

  const cancelUsernameEdit = () => {
    setIsEditingUsername(false);
    setEditedUsername(username);
    setUsernameError(null);
    setUsernameAvailable(null);
  };

  const usernameStatus = isCheckingUsername ? (
    <ActivityIndicator size="small" color={ink.muted} />
  ) : usernameAvailable !== null && editedUsername.length > 0 ? (
    <Ionicons
      name={usernameAvailable ? 'checkmark-circle' : 'close-circle'}
      size={20}
      color={usernameAvailable ? trend.up : danger}
    />
  ) : null;

  const links = [
    { icon: 'logo-instagram', placeholder: 'Instagram username', value: instagramUsername, onChange: setInstagramUsername },
    { icon: 'logo-tiktok', placeholder: 'TikTok username', value: tiktokUsername, onChange: setTiktokUsername },
    { icon: 'logo-discord', placeholder: 'Discord username', value: discordUsername, onChange: setDiscordUsername },
  ] as const;

  const renderPerson = (user: RemoteUser, action: React.ReactNode) => (
    <View key={user.id} style={[styles.person, { borderBottomColor: ink.hairline }]}>
      <TouchableOpacity style={styles.personInfo} onPress={() => handleViewUserProfile(user)} activeOpacity={0.7}>
        <UserAvatar uri={user.profile_picture_url} username={user.username} size={36} />
        <Text variant="body" weight="medium" tone="primary" numberOfLines={1} style={layout.flex1}>@{user.username}</Text>
      </TouchableOpacity>
      {action}
    </View>
  );

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Profile and friends">
      <KeyboardAvoidingView style={layout.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.identity}>
            <TouchableOpacity
              onPress={handlePickProfilePicture}
              disabled={isUploadingPicture}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
              style={styles.picture}
            >
              {isUploadingPicture ? (
                <View style={styles.uploading}>
                  <ActivityIndicator color={ink.primary} />
                </View>
              ) : (
                <UserAvatar uri={profilePictureUrl} username={username} size={AVATAR} />
              )}
              <Text variant="meta" tone="secondary">Change picture</Text>
            </TouchableOpacity>

            {isEditingUsername ? (
              <View style={styles.editor}>
                <TextField
                  prefix="@"
                  value={editedUsername}
                  onChangeText={setEditedUsername}
                  placeholder="Username"
                  autoFocus
                  right={usernameStatus}
                />
                {usernameError && editedUsername !== username ? (
                  <Text variant="meta" style={styles.error}>{usernameError}</Text>
                ) : null}
                <View style={styles.editorActions}>
                  <StatusButton title="Cancel" variant="secondary" onPress={cancelUsernameEdit} style={layout.flex1} />
                  <StatusButton
                    title={isSavingUsername ? 'Saving...' : 'Save'}
                    onPress={handleSaveUsername}
                    disabled={isSavingUsername || (usernameAvailable === false && editedUsername !== username)}
                    style={layout.flex1}
                  />
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.username}
                onPress={() => setIsEditingUsername(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Edit username"
              >
                <Text variant="title" weight="semiBold" tone="primary" numberOfLines={1}>@{username}</Text>
                <Ionicons name="pencil" size={16} color={ink.muted} />
              </TouchableOpacity>
            )}
          </View>

          <View>
            <SectionLabel>Friends</SectionLabel>
            <TextField
              icon="search"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Add by username"
              clearable
              right={isSearching ? <ActivityIndicator size="small" color={ink.muted} /> : null}
            />
            {searchResults.map(user =>
              renderPerson(
                user,
                <StatusButton
                  title={addingFriendId === user.id ? 'Adding...' : 'Add'}
                  variant="secondary"
                  size="small"
                  onPress={() => handleAddFriend(user)}
                  disabled={addingFriendId === user.id}
                />,
              ),
            )}
            {searchQuery.length >= 2 && !isSearching && searchResults.length === 0 ? (
              <Text variant="meta" tone="muted" style={styles.note}>No one found with that username.</Text>
            ) : null}

            {isLoadingFriends ? (
              [1, 2, 3].map(i => <SkeletonCard key={i} variant="leaderboard-row" />)
            ) : friends.length === 0 ? (
              <Text variant="meta" tone="muted" style={styles.note}>No friends yet.</Text>
            ) : (
              friends.map(friend =>
                renderPerson(
                  friend.user,
                  <IconButton
                    icon="person-remove-outline"
                    onPress={() => handleRemoveFriend(friend)}
                    disabled={removingFriendId === friend.user.id}
                  />,
                ),
              )
            )}
          </View>

          <View style={styles.links}>
            <SectionLabel style={styles.linksTitle}>Social links</SectionLabel>
            <Text variant="meta" tone="muted">Shown on your public profile.</Text>
            {links.map(link => (
              <TextField
                key={link.icon}
                icon={link.icon}
                value={link.value}
                onChangeText={link.onChange}
                placeholder={link.placeholder}
              />
            ))}
            <StatusButton
              title={isSavingSocials ? 'Saving...' : 'Save links'}
              variant="secondary"
              onPress={handleSaveSocialLinks}
              disabled={isSavingSocials}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <UserProfileModal visible={showUserProfile} onClose={() => setShowUserProfile(false)} user={selectedUser} />
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingVertical: space.section, gap: space.section },
  identity: { alignItems: 'center', gap: space.lg },
  picture: { alignItems: 'center', gap: space.sm },
  uploading: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: radius.pill,
    backgroundColor: surface.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  editor: { alignSelf: 'stretch', gap: space.md },
  editorActions: { flexDirection: 'row', gap: space.md },
  error: { color: danger },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  personInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  note: { paddingVertical: space.md },
  links: { gap: space.sm },
  linksTitle: { marginBottom: 0 },
});
