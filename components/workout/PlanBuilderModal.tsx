// Chat that builds one workout from a request, then refines it.
import Button from '@/components/Button';
import Card from '@/components/Card';
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import ScreenModal from '@/components/ui/ScreenModal';
import ModalFooter from '@/components/workout/ModalFooter';
import { aiWorkoutGenerator } from '@/lib/ai/aiWorkoutGenerator';
import { surface } from '@/lib/ui/status';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View as RNView,
} from 'react-native';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface PlanBuilderModalProps {
  visible: boolean;
  onComplete: (planText: string) => void;
  onCancel: () => void;
  initialRequest?: string;
  /** Send `initialRequest` as soon as the modal opens (hand-offs like "Train this"). */
  autoSubmit?: boolean;
}

const PlanBuilderModal: React.FC<PlanBuilderModalProps> = ({
  visible,
  onComplete,
  onCancel,
  initialRequest = '',
  autoSubmit = false,
}) => {
  const ink = useInk();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState(initialRequest);
  const [currentPlan, setCurrentPlan] = useState('');
  const [isPlanExpanded, setIsPlanExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [contextQuestions, setContextQuestions] = useState<string[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (visible) {
      setMessages([]);
      setCurrentPlan('');
      setIsPlanExpanded(false);
      setContextQuestions([]);
      setInputText(initialRequest);
    }
  }, [visible, initialRequest]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const handleSendMessage = useCallback(async (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setContextQuestions([]);
    setIsLoading(true);
    Keyboard.dismiss();

    try {
      if (currentPlan) {
        const chatHistory = messages.map(m => ({ role: m.role, content: m.content }));
        const result = await aiWorkoutGenerator.refinePlan(currentPlan, chatHistory, trimmed);

        if (result.noteText !== currentPlan) {
          setCurrentPlan(result.noteText);
        }

        const assistantMessage: ChatMessage = {
          id: `assistant_${Date.now()}`,
          role: 'assistant',
          content: result.response,
        };
        setMessages(prev => [...prev, assistantMessage]);

        if (result.followUpQuestions && result.followUpQuestions.length > 0) {
          setContextQuestions(result.followUpQuestions);
        }
      } else {
        const result = await aiWorkoutGenerator.generateWorkoutNote({ customRequest: trimmed });
        setCurrentPlan(result.noteText);

        const assistantMessage: ChatMessage = {
          id: `assistant_${Date.now()}`,
          role: 'assistant',
          content: `Here's a ${result.title.toLowerCase()}. ${result.contextQuestions && result.contextQuestions.length > 0 ? 'A few questions to refine it:' : 'Have a look below.'}`,
        };
        setMessages(prev => [...prev, assistantMessage]);

        if (result.contextQuestions && result.contextQuestions.length > 0) {
          setContextQuestions(result.contextQuestions);
        }
      }
    } catch (error) {
      console.error('Error in plan builder:', error);
      const errorMessage: ChatMessage = {
        id: `assistant_${Date.now()}`,
        role: 'assistant',
        content: "Sorry, I couldn't process that. Please try again.",
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [currentPlan, messages, isLoading]);

  // Auto-submit once per open, after the open-reset has cleared the last session.
  const autoSentRef = useRef(false);
  useEffect(() => {
    if (!visible) {
      autoSentRef.current = false;
      return;
    }
    if (!autoSubmit || !initialRequest.trim() || autoSentRef.current) return;
    if (messages.length > 0 || currentPlan || isLoading) return;
    autoSentRef.current = true;
    handleSendMessage(initialRequest);
  }, [visible, autoSubmit, initialRequest, messages.length, currentPlan, isLoading, handleSendMessage]);

  const handleQuestionPress = (question: string) => {
    if (!isLoading) {
      handleSendMessage(question);
    }
  };

  const handleUsePlan = () => {
    if (currentPlan) {
      onComplete(currentPlan);
    }
  };

  const canSend = !!inputText.trim() && !isLoading;

  return (
    <ScreenModal visible={visible} onClose={onCancel} title="Generate a workout">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.flex}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {messages.length === 0 && (
            <Text variant="body" tone="secondary" style={styles.lineHeight}>
              Say what you want to train and how long you have. You can adjust the plan before you start.
            </Text>
          )}

          {messages.map(message => (
            <RNView
              key={message.id}
              style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}
            >
              <Text variant="body" tone="primary" style={styles.lineHeight}>{message.content}</Text>
            </RNView>
          ))}

          {contextQuestions.length > 0 && !isLoading && (
            <RNView style={styles.questions}>
              {contextQuestions.map(question => (
                <TouchableOpacity
                  key={question}
                  style={styles.question}
                  onPress={() => handleQuestionPress(question)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                >
                  <Text variant="body" tone="primary">{question}</Text>
                </TouchableOpacity>
              ))}
            </RNView>
          )}

          {currentPlan ? (
            <TouchableOpacity onPress={() => setIsPlanExpanded(!isPlanExpanded)} activeOpacity={0.8} accessibilityState={{ expanded: isPlanExpanded }}>
              <Card>
                <RNView style={styles.planHeader}>
                  <Text variant="emphasis" weight="semiBold" tone="primary">Your plan</Text>
                  <Ionicons name={isPlanExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={ink.faint} />
                </RNView>
                <Text variant="body" tone="secondary" style={styles.lineHeight} numberOfLines={isPlanExpanded ? undefined : 4}>
                  {currentPlan}
                </Text>
              </Card>
            </TouchableOpacity>
          ) : null}

          {isLoading && <ActivityIndicator color={ink.secondary} style={styles.loading} />}
        </ScrollView>

        <ModalFooter>
          <RNView style={styles.inputRow}>
            <TextInput
              style={[styles.input, { color: ink.primary }]}
              value={inputText}
              onChangeText={setInputText}
              placeholder={currentPlan ? 'Change something' : 'Push day, 45 minutes'}
              placeholderTextColor={ink.faint}
              multiline
              maxLength={500}
              editable={!isLoading}
              onSubmitEditing={() => handleSendMessage(inputText)}
              blurOnSubmit={false}
            />
            <IconButton icon="arrow-up" onPress={() => handleSendMessage(inputText)} disabled={!canSend} />
          </RNView>
          {currentPlan ? <Button title="Use this plan" onPress={handleUsePlan} disabled={isLoading} /> : null}
        </ModalFooter>
      </KeyboardAvoidingView>
    </ScreenModal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chatContent: { padding: screenGutter, gap: space.lg },
  lineHeight: { lineHeight: lineHeightFor(type.body) },
  bubble: { maxWidth: '85%', borderRadius: radius.card },
  userBubble: {
    alignSelf: 'flex-end',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: surface.raised,
  },
  assistantBubble: { alignSelf: 'flex-start' },
  questions: { gap: space.sm, alignItems: 'flex-start' },
  question: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  planHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  loading: { alignSelf: 'flex-start' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    borderRadius: radius.card,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    backgroundColor: surface.card,
  },
  input: { flex: 1, fontSize: type.body, minHeight: 40, maxHeight: 100, paddingVertical: space.sm },
});

export default PlanBuilderModal;
