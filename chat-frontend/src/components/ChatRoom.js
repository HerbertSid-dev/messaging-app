import React, { useState, useEffect, useRef } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import './ChatRoom.css';

const ChatRoom = ({ username }) => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [connected, setConnected] = useState(false);
  const stompClient = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Connect to WebSocket
    const socket = new SockJS('http://localhost:8080/ws');
    stompClient.current = new Client({
      webSocketFactory: () => socket,
      debug: (str) => console.log(str),
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true);
        
        // Subscribe to public topic
        stompClient.current.subscribe('/topic/public', (message) => {
          const newMessage = JSON.parse(message.body);
          setMessages((prev) => [...prev, newMessage]);
        });

        // Announce user joined
        stompClient.current.publish({
          destination: '/app/chat.addUser',
          body: JSON.stringify({
            sender: username,
            type: 'JOIN',
            content: ''
          })
        });
      },
      onStompError: (frame) => {
        console.error('Broker reported error: ' + frame.headers['message']);
        console.error('Additional details: ' + frame.body);
      }
    });

    stompClient.current.activate();

    // Cleanup on unmount
    return () => {
      if (stompClient.current) {
        stompClient.current.deactivate();
      }
    };
  }, [username]);

  const sendMessage = () => {
    if (inputMessage.trim() && stompClient.current) {
      const chatMessage = {
        sender: username,
        content: inputMessage,
        type: 'CHAT',
        timestamp: new Date().toISOString()
      };
      
      stompClient.current.publish({
        destination: '/app/chat.sendMessage',
        body: JSON.stringify(chatMessage)
      });
      
      setInputMessage('');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>Welcome, {username}!</h2>
        <div className="connection-status">
          {connected ? '🟢 Connected' : '🔴 Connecting...'}
        </div>
      </div>
      
      <div className="messages-container">
        {messages.map((msg, index) => (
          <div
            key={msg.id || index}
            className={`message ${msg.sender === username ? 'own-message' : 'other-message'} ${
              msg.type === 'JOIN' ? 'system-message' : msg.type === 'LEAVE' ? 'system-message' : ''
            }`}
          >
            {msg.type === 'CHAT' && (
              <>
                <div className="message-sender">{msg.sender}</div>
                <div className="message-content">{msg.content}</div>
                <div className="message-time">{formatTime(msg.timestamp)}</div>
              </>
            )}
            {msg.type === 'JOIN' && (
              <div className="system-text">✨ {msg.sender} joined the chat</div>
            )}
            {msg.type === 'LEAVE' && (
              <div className="system-text">👋 {msg.sender} left the chat</div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="input-container">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type a message..."
          className="message-input"
          disabled={!connected}
        />
        <button onClick={sendMessage} className="send-button" disabled={!connected}>
          Send
        </button>
      </div>
    </div>
  );
};

export default ChatRoom;