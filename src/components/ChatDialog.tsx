import React from 'react';
import { Send, Bot, User, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { AppState, AppAction, EffectiveCatalog, MasterCatalog, ExamItem } from '../domain/types';
import { parseUserInput, findPathMatches, updatePathWithAnswer, getExamDisplayPath, ExamPath } from '../domain/decisionTree';

interface Message {
  id: string;
  type: 'bot' | 'user';
  content: string;
  timestamp: Date;
  options?: string[];
  examKey?: string;
  field?: string;
}

interface ChatDialogProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function ChatDialog({ state, dispatch }: ChatDialogProps) {
  const idRef = React.useRef(0);
  const newId = () => {
    idRef.current += 1;
    return `${Date.now()}-${idRef.current}`;
  };

  const [messages, setMessages] = React.useState<Message[]>(() => [{
    id: `${Date.now()}-init`,
    type: 'bot',
    content: "Ciao! Che esame o visita devi prenotare?",
    timestamp: new Date()
  }]);
  const [inputValue, setInputValue] = React.useState('');
  const [currentPath, setCurrentPath] = React.useState<ExamPath>({});
  const [lastQuestionField, setLastQuestionField] = React.useState<string | null>(null);
  const [selectedExam, setSelectedExam] = React.useState<string | null>(null);
  const [dataCollectionField, setDataCollectionField] = React.useState<string | null>(null);
  const [collectedData, setCollectedData] = React.useState<Record<string, string>>({});
  const [pendingConfirmExamKey, setPendingConfirmExamKey] = React.useState<string | null>(null);
  const [pendingUnknownBodyPart, setPendingUnknownBodyPart] = React.useState<string | null>(null);
  const [pendingCorrectionStep, setPendingCorrectionStep] = React.useState<boolean>(false);
  const [debugInfo, setDebugInfo] = React.useState<{
    parsedPath: ExamPath;
    matchCount: number;
    availableItems: string[];
  } | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const SHOW_CHAT_DEBUG = false;

  // Costruisce un catalogo di riconoscimento in base alla policy
  const getRecognitionCatalog = (): EffectiveCatalog | null => {
    // Usa il catalogo effettivo se la policy è active-only
    const policy = state.tenantManifest?.recognitionPolicy || 'recognize-all';
    if (policy === 'active-only') {
      return state.effectiveCatalog;
    }
    // recognize-all: crea un catalogo effettivo temporaneo da master
    if (!state.masterCatalog) return null;
    const allItems: Record<string, ExamItem> = {};
    const collect = (sections: MasterCatalog['sections']) => {
      sections.forEach(section => {
        section.items?.forEach(item => {
          allItems[item.key] = item as ExamItem;
        });
        if (section.sections) collect(section.sections as any);
      });
    };
    collect(state.masterCatalog.sections);
    return { items: allItems, keys: Object.keys(allItems) };
  };

  

  React.useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const addBotMessage = (content: string, options?: string[], examKey?: string, field?: string) => {
    const message: Message = {
      id: newId(),
      type: 'bot',
      content,
      timestamp: new Date(),
      options,
      examKey,
      field
    };
    setMessages((prev: Message[]) => [...prev, message]);
  };

  const formatNaturalExam = (exam: ExamItem, path: ExamPath): string => {
    const modalityMap: Record<string, string> = {
      XR: 'Radiografia',
      MR: 'Risonanza magnetica',
      CT: 'TC',
      US: 'Ecografia',
      MG: 'Mammografia'
    };
    const bpMap: Record<string, { name: string; gender: 'm' | 'f' }> = {
      knee: { name: 'ginocchio', gender: 'm' },
      shoulder: { name: 'spalla', gender: 'f' },
      ankle: { name: 'caviglia', gender: 'f' },
      wrist: { name: 'polso', gender: 'm' },
      hip: { name: 'anca', gender: 'f' },
      hand: { name: 'mano', gender: 'f' },
      foot: { name: 'piede', gender: 'm' },
      brain: { name: 'encefalo', gender: 'm' },
      head: { name: 'cranio', gender: 'm' },
      chest: { name: 'torace', gender: 'm' },
      abdomen: { name: 'addome', gender: 'm' },
      pelvis: { name: 'pelvi', gender: 'f' },
      cervical_spine: { name: 'colonna cervicale', gender: 'f' },
      lumbar_spine: { name: 'colonna lombare', gender: 'f' },
      // Vascular parts (plural forms mostly for phrase mapping)
      veins_lower: { name: 'vene arti inferiori', gender: 'm' },
      arteries_lower: { name: 'arterie arti inferiori', gender: 'f' },
      veins_upper: { name: 'vene arti superiori', gender: 'm' },
      arteries_upper: { name: 'arterie arti superiori', gender: 'f' },
      carotid: { name: 'carotidi', gender: 'f' }
    } as any;

    const modality = modalityMap[exam.modality] || exam.modality;

    // Special phrasing for Doppler
    if (exam.key.startsWith('US_doppler') || path.exam_family === 'doppler') {
      let phrase = 'EcoColorDoppler';
      const flow = ((): 'venous' | 'arterial' | undefined => {
        if (path.vascular_flow) return path.vascular_flow as any;
        if (exam.bodyPart?.startsWith('veins_')) return 'venous';
        if (exam.bodyPart?.startsWith('arteries_')) return 'arterial';
        return undefined;
      })();
      const limb = ((): 'upper' | 'lower' | 'carotid' | undefined => {
        if (path.limb_group) return path.limb_group as any;
        if (exam.bodyPart?.endsWith('_upper')) return 'upper';
        if (exam.bodyPart?.endsWith('_lower')) return 'lower';
        if (exam.bodyPart === 'carotid') return 'carotid';
        return undefined;
      })();
      if (flow) phrase += ` ${flow === 'venous' ? 'venoso' : 'arterioso'}`;
      if (limb === 'upper') phrase += ' agli arti superiori';
      else if (limb === 'lower') phrase += ' agli arti inferiori';
      else if (limb === 'carotid') phrase += ' alle carotidi';
      if (path.laterality) {
        const lat = path.laterality === 'bilateral' ? 'bilaterale' : (path.laterality === 'right' ? 'destro' : 'sinistro');
        phrase += ` ${lat}`;
      }
      return phrase.trim();
    }
    const bpInfo = exam.bodyPart ? bpMap[exam.bodyPart] : undefined;

    let phrase = modality;
    if (bpInfo) {
      const startsWithVowel = /^[aeiouàèéìòù]/i.test(bpInfo.name);
      const article = bpInfo.gender === 'm' ? (startsWithVowel ? "all'" : 'al ') : (startsWithVowel ? "all'" : 'alla ');
      phrase += ` ${article}${bpInfo.name}`;

      if (path.laterality) {
        const adj = path.laterality === 'bilateral' ? 'bilaterale' : (bpInfo.gender === 'm' ? (path.laterality === 'right' ? 'destro' : 'sinistro') : (path.laterality === 'right' ? 'destra' : 'sinistra'));
        phrase += ` ${adj}`;
      }
    }

    // Append contrast information when relevant
    const needsContrastLabel = exam.required.includes('contrast');
    if (needsContrastLabel) {
      let contrastLabel: string | undefined;
      if (path.contrast === 'yes') contrastLabel = 'con contrasto';
      else if (path.contrast === 'no') contrastLabel = 'senza contrasto';
      else if (exam.defaults && typeof exam.defaults.contrast === 'string') {
        const def = String(exam.defaults.contrast).toLowerCase();
        contrastLabel = def === 'none' || def === 'no' ? 'senza contrasto' : 'con contrasto';
      }
      if (contrastLabel) phrase += ` ${contrastLabel}`;
    }
    return phrase.trim();
  };

  const getGenderedLateralityQuestion = (items: ExamItem[], path: ExamPath, fallback: string): string => {
    const bp = path.bodyPart || (items.find(it => it.bodyPart)?.bodyPart as string | undefined);
    if (!bp) return fallback;
    const feminineParts = new Set([
      'shoulder','ankle','hip','hand','pelvis','cervical_spine','lumbar_spine','wrist' // wrist masculine normally, keep default masculine
    ]);
    const masculineParts = new Set(['knee','wrist','foot','brain','head','chest','abdomen']);
    if (feminineParts.has(bp)) return 'Destra, sinistra o bilaterale?';
    if (masculineParts.has(bp)) return 'Destro, sinistro o bilaterale?';
    return fallback;
  };

  const addUserMessage = (content: string) => {
    const message: Message = {
      id: newId(),
      type: 'user',
      content,
      timestamp: new Date()
    };
    setMessages((prev: Message[]) => [...prev, message]);
  };

  const handleSendMessage = () => {
    if (!inputValue.trim()) return;
    
    addUserMessage(inputValue);
    processUserInput(inputValue);
    setInputValue('');
  };

  const processUserInput = (input: string) => {
    const recognitionCatalog = getRecognitionCatalog();
    if (!recognitionCatalog) {
      addBotMessage("Mi dispiace, il catalogo non è ancora caricato. Riprova tra poco.");
      return;
    }

    if (pendingUnknownBodyPart) {
      // Conferma parte del corpo non riconosciuta
      const confirmation = input.trim().toLowerCase();
      if (confirmation === 'si' || confirmation === 'sì' || confirmation === 'yes') {
        addBotMessage(`Non trovo esami per "${pendingUnknownBodyPart}".`);
      } else {
        addBotMessage('Ok, riproviamo. Per quale parte del corpo?');
      }
      setPendingUnknownBodyPart(null);
      return;
    }

    if (pendingConfirmExamKey) {
      const yesValues = ['si', 'sì', 'yes', 'ok', 'va bene', 'corretto'];
      if (yesValues.includes(input.trim().toLowerCase())) {
        if (pendingCorrectionStep) {
          // Step 1: l'utente ha accettato la correzione; ora chiediamo conferma finale naturale
          const recCatalog = getRecognitionCatalog();
          const item = recCatalog?.items[pendingConfirmExamKey];
          if (item) {
            const natural = formatNaturalExam(item, currentPath);
            addBotMessage(`${natural}. Corretto? (sì/no)`);
            setPendingCorrectionStep(false);
            return; // attende seconda conferma
          }
        } else {
          setSelectedExam(pendingConfirmExamKey);
          dispatch({ type: 'SELECT_ITEM', payload: pendingConfirmExamKey });
          setPendingConfirmExamKey(null);
          startDataCollection(pendingConfirmExamKey);
          return;
        }
      }
      // Consenti anche conferma scrivendo il nome completo
      const recCatalog = getRecognitionCatalog();
      const item = recCatalog?.items[pendingConfirmExamKey];
      if (item && input.trim().toLowerCase() === item.displayName.toLowerCase()) {
        setSelectedExam(pendingConfirmExamKey);
        dispatch({ type: 'SELECT_ITEM', payload: pendingConfirmExamKey });
        setPendingConfirmExamKey(null);
        startDataCollection(pendingConfirmExamKey);
        return;
      }
      // Se no o altro, ripartiamo
      const noValues = ['no', 'n', 'nope'];
      if (noValues.includes(input.trim().toLowerCase())) {
        setPendingConfirmExamKey(null);
        setPendingCorrectionStep(false);
        addBotMessage('Ok, specifichiamo meglio. Quale esame intendi?');
        return;
      }
      // Altrimenti trattalo come nuovo input
    }

    if (selectedExam && dataCollectionField) {
      // Fase 3: Raccolta dati aggiuntivi (indication, egfr, etc.)
      handleFieldInput(input);
    } else if (lastQuestionField) {
      // Fase 2: Risposta a domanda di disambiguazione
      handleDisambiguationAnswer(input);
    } else {
      // Fase 1: Riconoscimento iniziale esame
      handleInitialExamRecognition(input, recognitionCatalog);
    }
  };

  const handleInitialExamRecognition = (input: string, recognitionCatalog: EffectiveCatalog) => {
    // Parse dell'input iniziale
    const parsedPath = parseUserInput(input, state.recognitionDictionary);
    console.log('Parsed path:', parsedPath);
    
    // Debug: mostra cosa è stato riconosciuto
    const allItems = Object.values(recognitionCatalog.items);
    const availableItems = allItems.map(item => 
      `${item.modality}.${item.bodyPart || 'any'}.${item.displayName}`
    );
    
    setDebugInfo({
      parsedPath,
      matchCount: 0,
      availableItems
    });
    
    // Trova i match
    const result = findPathMatches(recognitionCatalog, parsedPath);
    console.log('Path match result:', result);
    
    // Aggiorna debug info
    setDebugInfo((prev) => prev ? {
      ...prev,
      matchCount: result.items.length
    } : null);
    
    setCurrentPath(result.path);
    
    if (result.items.length === 0) {
      addBotMessage("Non ho trovato esami corrispondenti. Puoi essere più specifico? Ad esempio: 'TAC addome' o 'RM ginocchio'");
      return;
    }
    
    if (result.isComplete && result.items.length === 1) {
      // Esame identificato univocamente
      const exam = result.items[0];
      const natural = formatNaturalExam(exam, result.path);
      addBotMessage(`${natural}. Corretto? (sì/no)`);
      setPendingConfirmExamKey(exam.key);
    } else if (result.correctionPath) {
      // Suggerimento di correzione (es. RM cranio → TC cranio)
      const exam = result.items[0];
      const natural = formatNaturalExam(exam, result.correctionPath);
      addBotMessage(`Forse intendi: ${natural}? (sì/no)`);
      // Se l'utente conferma, adotteremo il primo item con il correctionPath
      setPendingConfirmExamKey(exam.key);
      setCurrentPath(result.correctionPath);
      setPendingCorrectionStep(true);
      // Dopo conferma proseguiremo nella raccolta
    } else if (result.nextQuestion) {
      // Serve disambiguazione
      setLastQuestionField(result.nextField!);
      const q = result.nextField === 'laterality'
        ? getGenderedLateralityQuestion(result.items as any, result.path, result.nextQuestion)
        : result.nextQuestion;
      addBotMessage(q, result.nextOptions);
      // Se stiamo chiedendo bodyPart ma non sono state trovate opzioni specifiche, abilita conferma sconosciuto
      if (result.nextField === 'bodyPart' && (!result.nextOptions || result.nextOptions.length === 0)) {
        // L'utente fornirà testo libero; se non riconosciuto nei mappings, avvieremo una conferma
        setPendingUnknownBodyPart('pending');
      }
    } else {
      // Fallback - mostra opzioni
      const options = result.items.slice(0, 5).map(item => item.displayName);
      addBotMessage("Ho trovato questi esami. Quale intendi?", options);
    }
  };

  const handleDisambiguationAnswer = (input: string) => {
    if (!lastQuestionField) return;
    const recognitionCatalog = getRecognitionCatalog();
    if (!recognitionCatalog) return;
    
    // Aggiorna il path con la risposta
    const updatedPath = updatePathWithAnswer(currentPath, lastQuestionField, input, state.recognitionDictionary);
    console.log('[Chat] Answer to field', lastQuestionField, 'value=', input);
    console.log('[Chat] Updated path →', updatedPath);
    
    // Trova i nuovi match
    const result = findPathMatches(recognitionCatalog, updatedPath);
    console.log('[Chat] Match result after answer → items:', result.items.map(i => i.key), 'nextField:', result.nextField, 'isComplete:', result.isComplete);
    
    setCurrentPath(result.path);
    setLastQuestionField(null);
    
    if (result.items.length === 0) {
      // Se è un Doppler e abbiamo entrambe le assi, informa e non resettare
      const p: any = result.path || {};
      if (p.exam_family === 'doppler' && p.vascular_flow && p.limb_group) {
        const flowLbl = p.vascular_flow === 'venous' ? 'venoso' : 'arterioso';
        const limbLbl = p.limb_group === 'upper' ? 'arti superiori' : 'arti inferiori';
        addBotMessage(`Non trovo EcoColorDoppler ${flowLbl} agli ${limbLbl} in catalogo.`);
        return;
      }
      console.warn('[Chat] No matches after answer. Resetting chat. Path=', result.path);
      addBotMessage("Non ho trovato esami con queste caratteristiche. Ricominciamo?");
      resetChatWithReason('no_matches_after_disambiguation');
      return;
    }
    
    if (result.isComplete && result.items.length === 1) {
      // Esame identificato
      const exam = result.items[0];
      const natural = formatNaturalExam(exam, result.path);
      addBotMessage(`${natural}. Corretto? (sì/no)`);
      setPendingConfirmExamKey(exam.key);
    } else if (result.nextQuestion) {
      // Serve altra disambiguazione
      setLastQuestionField(result.nextField!);
      const q = result.nextField === 'laterality'
        ? getGenderedLateralityQuestion(result.items as any, result.path, result.nextQuestion)
        : result.nextQuestion;
      addBotMessage(q, result.nextOptions);
      if (result.nextField === 'bodyPart' && (!result.nextOptions || result.nextOptions.length === 0)) {
        setPendingUnknownBodyPart('pending');
      }
    } else {
      // Mostra opzioni rimanenti
      const options = result.items.slice(0, 5).map(item => item.displayName);
      addBotMessage("Scegli tra questi esami:", options);
    }
  };

  const startDataCollection = (examKey: string) => {
    if (!state.effectiveCatalog) return;
    const exam = state.effectiveCatalog.items[examKey];
    if (!exam) {
      console.warn('[Chat] startDataCollection: exam not found for key', examKey);
      addBotMessage('Si è verificato un problema nel recupero dei dettagli dell\'esame. Riproviamo.');
      return resetChatWithReason('exam_not_found');
    }
    
    // Trova i campi da raccogliere (escludi quelli già nel path)
    const fieldsToCollect = exam.required.filter(field => 
      !['modality', 'bodyPart'].includes(field) && // questi sono già determinati
      !(field === 'laterality' && currentPath.laterality) && // se già specificato
      !(field === 'contrast' && currentPath.contrast) // se già specificato
    );
    
    if (fieldsToCollect.length === 0) {
      // Nessun campo aggiuntivo da raccogliere
      completeBooking(examKey);
      return;
    }
    
    // Inizia con il primo campo da raccogliere
    askNextDataField(examKey, fieldsToCollect, 0);
  };

  const askNextDataField = (examKey: string, fields: string[], fieldIndex: number) => {
    if (fieldIndex >= fields.length) {
      completeBooking(examKey);
      return;
    }
    
    const field = fields[fieldIndex];
    const exam = state.effectiveCatalog!.items[examKey];
    const defaultValue = exam.defaults?.[field];
    
    setDataCollectionField(field);
    
    let question = getFieldQuestion(field);
    if (defaultValue) {
      question += ` (default: ${defaultValue})`;
    }
    
    addBotMessage(question);
    // Se chiediamo bodyPart e l'utente inserisce un valore non mappato, chiedi conferma e informa che non esiste
    if (field === 'bodyPart') {
      // Hook gestito in handleDisambiguationAnswer/updatePathWithAnswer; qui teniamo solo lo stato di conferma
      setPendingUnknownBodyPart('');
    }
  };

  const handleFieldInput = (input: string) => {
    if (!selectedExam || !dataCollectionField || !state.effectiveCatalog) return;
    
    const exam = state.effectiveCatalog.items[selectedExam];
    const fieldsToCollect = exam.required.filter(field => 
      !['modality', 'bodyPart'].includes(field) &&
      !(field === 'laterality' && currentPath.laterality) &&
      !(field === 'contrast' && currentPath.contrast)
    );
    const currentIndex = fieldsToCollect.indexOf(dataCollectionField);
    
    // Salva il valore
    setCollectedData(prev => ({ ...prev, [dataCollectionField]: input }));
    
    // Passa al campo successivo
    setDataCollectionField(null);
    askNextDataField(selectedExam, fieldsToCollect, currentIndex + 1);
  };

  const completeBooking = (examKey: string) => {
    const exam = state.effectiveCatalog!.items[examKey];
    const pathDisplay = getExamDisplayPath(exam, currentPath);
    
    // Combina i dati del path con i dati raccolti
    const allData = { ...currentPath, ...collectedData };
    
    addBotMessage(
      `Perfetto! Ho raccolto tutte le informazioni:\n\n` +
      `📋 Esame: ${exam.displayName}\n` +
      `🔍 Dettagli: ${pathDisplay}\n` +
      `📝 Codice: ${exam.orderCode}\n\n` +
      `Dati raccolti:\n${Object.entries(allData)
        .filter(([_, value]) => value)
        .map(([key, value]) => `• ${key}: ${value}`)
        .join('\n')}\n\n` +
      `✅ La prenotazione è pronta!`
    );
    
    // Reset automatico dopo 3 secondi
    setTimeout(() => {
      resetChat();
    }, 3000);
  };

  const resetChatWithReason = (reason?: string) => {
    if (reason) console.warn('[Chat] Reset chat. Reason =', reason);
    setMessages([]);
    setCurrentPath({});
    setLastQuestionField(null);
    setSelectedExam(null);
    setDataCollectionField(null);
    setCollectedData({});
    addBotMessage("Ciao! Che esame o visita devi prenotare?");
  };
  const resetChat = () => resetChatWithReason('manual_or_default');

  const handleOptionSelect = (option: string) => {
    if (!state.effectiveCatalog) return;
    
    // Se è una risposta a una domanda di disambiguazione
    if (lastQuestionField) {
      addUserMessage(option);
      handleDisambiguationAnswer(option);
      return;
    }
    
    // Altrimenti è selezione diretta di un esame
    const examKey = Object.keys(state.effectiveCatalog.items).find(key => 
      state.effectiveCatalog!.items[key].displayName === option
    );
    
    if (examKey) {
      addUserMessage(option);
      setSelectedExam(examKey);
      
      // Seleziona l'esame nel catalogo
      dispatch({ type: 'SELECT_ITEM', payload: examKey });
      
      addBotMessage(`Perfetto! Hai scelto: ${option}`);
      startDataCollection(examKey);
    }
  };

  const getFieldQuestion = (field: string): string => {
    const questions: Record<string, string> = {
      laterality: "Su quale lato? (destro/sinistro/bilaterale)",
      contrast: "Serve il mezzo di contrasto? (sì/no/iodio/gadolinio)",
      indication: "Qual è l'indicazione clinica o il motivo dell'esame?",
      egfr: "Qual è il valore eGFR (funzionalità renale)?",
      weight: "Qual è il peso del paziente?",
      height: "Qual è l'altezza del paziente?",
      allergies: "Ci sono allergie note?",
      medications: "Assume farmaci particolari?",
      pregnancy: "C'è possibilità di gravidanza?",
      claustrophobia: "Soffre di claustrofobia?",
      metallic_implants: "Ha impianti metallici o pacemaker?",
      previous_exams: "Ha fatto esami simili in precedenza?"
    };
    
    return questions[field] || `Inserisci il valore per ${field}:`;
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="w-full h-full bg-white flex flex-col min-h-0">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-600" />
            Assistente Prenotazioni
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={resetChat}
            className="gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 min-h-0">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {messages.map(message => (
            <div
              key={message.id}
              className={`flex gap-3 justify-start`}
            >
              <div className={`w-8 h-8 ${message.type === 'user' ? 'bg-blue-600' : 'bg-blue-100'} rounded-full flex items-center justify-center flex-shrink-0`}>
                {message.type === 'user' ? (
                  <User className="h-4 w-4 text-white" />
                ) : (
                  <Bot className="h-4 w-4 text-blue-600" />
                )}
              </div>
              
              <div className={`max-w-[80%]`}>
                <div
                  className={`p-2 rounded-lg ${
                    message.type === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
                
                {/* Options */}
                {message.options && message.options.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {message.options.map((option, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        onClick={() => handleOptionSelect(option)}
                        className="w-full justify-start text-left h-auto p-2 text-xs"
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                )}
                {/* No timestamp under bubbles */}
              </div>
              
              {/* no right-side avatar; all messages left-aligned */}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={
                !selectedExam 
                  ? "Scrivi il nome dell'esame..." 
                  : dataCollectionField 
                    ? `Inserisci ${dataCollectionField}...`
                    : "Scrivi qui..."
              }
              className="flex-1"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputValue.trim()}
              size="icon"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          
          {/* Status */}
          {selectedExam && (
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                Esame: {state.effectiveCatalog?.items[selectedExam]?.displayName}
              </Badge>
              {dataCollectionField && (
                <Badge variant="secondary" className="text-xs">
                  Campo: {dataCollectionField}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Debug Info (hidden by default) */}
        {SHOW_CHAT_DEBUG && debugInfo && (
          <div className="border-t p-2 bg-gray-50">
            <details className="text-xs">
              <summary className="cursor-pointer text-gray-600">
                Debug: {debugInfo.matchCount} match trovati
              </summary>
              <div className="mt-1 space-y-1">
                <div>Path: {JSON.stringify(debugInfo.parsedPath)}</div>
                <div>Catalogo ({debugInfo.availableItems.length} items):</div>
                <div className="mt-1 max-h-32 overflow-y-auto">
                  {debugInfo.availableItems.map((item, index) => (
                    <div key={index} className="text-xs text-gray-600">• {item}</div>
                  ))}
                </div>
              </div>
            </details>
          </div>
        )}
      </CardContent>
    </div>
  );
}