/**
 * Bubble Popper Game
 * 
 * ============== GAME OVERVIEW ==============
 * A bubble shooting game built with React Native and Expo.
 * 
 * CURRENT IMPLEMENTATION:
 * - Bubble Spawning: Random horizontal positions every 0.5s
 * - Bubble Movement: Upward motion until off-screen
 * - Static Gun: Fixed at bottom center
 * - Basic Laser: Vertical red line appearing for 0.3s on tap
 * - Simple Hit Detection: X-axis distance comparison
 * - Game Flow: Start screen, 120s countdown, score tracking, game over screen
 * 
 * ============== STUDENT ASSIGNMENT ==============
 * Your task is to extend this game by implementing a movable gun that can
 * fire in different directions to make the game more engaging.
 * 
 * ASSESSMENT CRITERIA:
 * 1. Functionality: Gun movement and response to input
 * 2. Code Quality: Structure, comments, efficiency
 * 3. User Experience: Intuitive gameplay, visual appeal
 * 4. Creativity: Unique features beyond requirements
 * 5. Performance: Smooth operation without issues
 * 
 * TIPS:
 * - Use React Native's touch handling for smooth control
 * - Consider Animated API for smoother animations
 * - Clean up any event listeners or timers you add
 * - Test on different device sizes for responsive UI
 */

import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Dimensions, Pressable, Animated  } from 'react-native';
import Bubble from './components/Bubble';
import { Audio } from 'expo-av';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function GameScreen() {
  /**
   * Game State
   * 
   * These state variables manage the core game functionality:
   * - gameStarted/gameOver: Control game flow
   * - score/timeLeft: Track player progress
   * - bubbles: Array of bubble objects with positions
   * - laserVisible: Controls when the laser is shown
   */
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(120);
  const [bubbles, setBubbles] = useState([]);
  const [laserVisible, setLaserVisible] = useState(false);
  const [laserLine, setLaserLine] = useState(null);
  const [lastTouch, setLastTouch] = useState(null);
  const [flashes, setFlashes] = useState([]);
  const [isCooldown, setIsCooldown] = useState(false);
  const [cooldownProgress, setCooldownProgress] = useState(0);
  const COOLDOWN_MS = 800; 

  /**
   * ============== STUDENT TASK 1 ==============
   * TODO: IMPLEMENT MOVABLE GUN
   * 
   * Currently the gun is fixed in the middle. Modify this code to:
   * 1. Add state to track gun position (both X and Y coordinates)
   * 2. Allow the gun to move based on user input (e.g., touch/drag or buttons)
   * 3. Ensure the gun stays within screen boundaries
   * 
   * Example implementation approach:
   * const [gunPosition, setGunPosition] = useState({ 
   *   x: screenWidth / 2 - gunWidth / 2, 
   *   y: screenHeight - 70
   * });
   */
  
  // Fixed gun position - currently in the middle (MODIFY THIS)
  const [gunPosition, setGunPosition] = useState({
    x: screenWidth / 2,
    y: screenHeight - 60,
  });
  const [gunAngle, setGunAngle] = useState(0);
  
  /**
   * ============== STUDENT TASK 2 ==============
   * TODO: IMPLEMENT GUN MOVEMENT
   * 
   * Add functions to:
   * 1. Handle touch/drag events to move the gun
   * 2. Update the gun position state
   * 3. Add visual feedback for active controls
   * 
   * Example implementation approach:
   * const handleTouchMove = (event) => {
   *   const { locationX, locationY } = event.nativeEvent;
   *   // Apply constraints to keep gun on screen
   *   setGunPosition({ x: locationX - gunWidth/2, y: locationY });
   * };
   */
  
  // Refs for game timers and IDs
  const bubbleIdRef = useRef(1);
  const timerRef = useRef(null);
  const bubbleTimerRef = useRef(null);
  const laserTimeoutRef = useRef(null);
  const isCooldownRef = useRef(false);
  const cooldownIntervalRef = useRef(null); 
  const shake = useRef(new Animated.Value(0)).current;
  
  /**
   * Handle tap to shoot laser
   * Currently fires the laser on any tap when game is active
   */
  const handleTap = () => {
    if (!gameStarted || gameOver) return;
    fireLaser();
  };
 
  /**
     * Update gun angle based on user touch
     * This function tracks the user's touch position relative to the gun base
     * and calculates the angle needed to rotate the gun barrel toward that point.
     * - Stores the latest touch coordinates (used when firing)
     * - Calculates angle using atan2 (dy, dx)
     * - Adjusts rotation so the gun points upward at 0°
     * Triggered on touch via onPressIn during gameplay.
     */
  const handleTouchMove = (event) => {
    const { pageX, pageY } = event.nativeEvent;
    setLastTouch({ x: pageX, y: pageY });
    const dx = pageX - gunPosition.x;
    const dy = pageY - gunPosition.y;
    const angleRad = Math.atan2(dy, dx);
    const angleDeg = angleRad * (180 / Math.PI);
    setGunAngle(angleDeg + 90);
  };

  /**
   * Fire a laser from the gun center
   * Creates visible laser and checks for bubble hits
   */
  const fireLaser =  async() => {
    if (!gameStarted || gameOver) return;
    if (!lastTouch) return;
    if (isCooldownRef.current) {
      console.log('🧊 In cooldown, shot blocked');
      return;
    }
    // Start cooldown
    isCooldownRef.current = true;
    setIsCooldown(true);
    setCooldownProgress(1); 
    let start = null;
    function animateCooldown(timestamp) {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;
      const fraction = Math.max(0, 1 - elapsed / COOLDOWN_MS);
      setCooldownProgress(fraction);
      if (fraction > 0) {
        cooldownIntervalRef.current = requestAnimationFrame(animateCooldown);
      } else {
        isCooldownRef.current = false;
        setIsCooldown(false);
      }
    }
    cooldownIntervalRef.current = requestAnimationFrame(animateCooldown);
    // Play sound
    const { sound } = await Audio.Sound.createAsync(
      require('./assets/sounds/laser2.mp3'),
      { shouldPlay: true }
    );
    sound.setOnPlaybackStatusUpdate(status => {
      if (status.didJustFinish) {
        sound.unloadAsync();
      }
    });
    if (laserTimeoutRef.current) {
      clearTimeout(laserTimeoutRef.current);
    }
    const startX = gunPosition.x;
    const startY = gunPosition.y;
    // Use barrel angle directly
    const angleDeg = gunAngle - 90;
    const angleRad = (angleDeg * Math.PI) / 180;
    const laserLength = 1000;
    setLaserLine({ x: startX, y: startY, angle: angleDeg, length: laserLength });
    // Make laser visible
    setLaserVisible(true);
    // Brief horizontal shake on shot
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1,  duration: 30, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 30, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0,  duration: 60, useNativeDriver: true }),
    ]).start();
    /**
       * ============== STUDENT TASK 3 ==============
       * TODO: MODIFY LASER FIRING
       * 
       * Currently the laser always fires from the center.
       * Update this to:
       * 1. Fire from the current gun position
       * 2. Consider firing angle/direction based on gun orientation
       * 3. Add visual or sound effects for better feedback
       * 
       * Example implementation approach:
       * - Calculate laser end point based on angle
       * - Update laser rendering to show angled beam
       * - Add impact effects when laser hits bubbles
       */
      
    // Check for hits immediately
    checkHits(startX, startY, angleRad);
    // Make laser disappear after 300ms
    laserTimeoutRef.current = setTimeout(() => {
      setLaserVisible(false);
      setLaserLine(null);
    }, 300);
  };
  
  /**
   * Check if laser hits any bubbles
   * @param {number} laserX - X coordinate of the laser
   */
  const checkHits = (startX, startY, angleRad) => {
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    setBubbles(prevBubbles => {
      let hitCount = 0;
      const newScoreBubbles = prevBubbles.filter(bubble => {
        const cx = bubble.x + bubble.radius;
        const cy = bubble.y + bubble.radius;
        const r = bubble.radius;
        const fx = cx - startX;
        const fy = cy - startY;
        const t = fx * dx + fy * dy;
        if (t < 0 || t > 1000) {
          return true; 
        }
        const closestX = startX + t * dx;
        const closestY = startY + t * dy;
        const distSquared = (closestX - cx) ** 2 + (closestY - cy) ** 2;
        const laserWidth = 6;
        const hit = distSquared <= (r + laserWidth) ** 2;
        if (hit) {
          hitCount++;
          const id = Date.now() + Math.random();
          setFlashes(prev => [...prev, { id, x: cx, y: cy }]);
          setTimeout(() => {
            setFlashes(prev => prev.filter(f => f.id !== id));
          }, 150);
          return false; 
        } else {
          return true; 
        }
      });

      if (hitCount > 0) {
        setScore(prev => prev + hitCount);
      } else {
        console.log('❌ No bubbles hit');
      }
      return newScoreBubbles;
    });
  };

  /**
   * Spawn a new bubble with random horizontal position
   * Creates bubble at bottom of screen with random X position
   */
  const spawnBubble = () => {
    const radius = 30;
    const colors = ['red', 'green', 'blue', 'purple', 'orange', 'pink', 'yellow'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    // Ensure bubble stays within screen bounds
    const maxX = screenWidth - (radius * 2);
    const newBubble = {
      id: bubbleIdRef.current++,
      x: Math.random() * maxX,
      y: screenHeight - 100, // Start near bottom of screen
      radius: radius,
      color: color,
    };
    setBubbles(prev => [...prev, newBubble]);
  };
  
  /**
   * Start the game
   * Initializes game state and starts timers for bubble spawning and countdown
   */
  const startGame = () => {
    setGameStarted(true);
    setGameOver(false);
    setScore(0);
    setTimeLeft(120);
    setBubbles([]);
    setLaserVisible(false);
    bubbleIdRef.current = 1;
    
    // Start spawning bubbles every 500ms
    bubbleTimerRef.current = setInterval(spawnBubble, 500);
    
    // Start countdown timer
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Game over
          clearInterval(timerRef.current);
          clearInterval(bubbleTimerRef.current);
          setGameOver(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };
  
  /**
   * Reset game
   * Returns game to initial state and cleans up timers
   */
  const resetGame = () => {
    setGameStarted(false);
    setGameOver(false);
    setBubbles([]);
    setScore(0);
    setTimeLeft(120);
    setLaserVisible(false);
    bubbleIdRef.current = 1;
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (bubbleTimerRef.current) clearInterval(bubbleTimerRef.current);
  };
  
  /**
   * Move bubbles upward
   * Uses effect to animate bubbles moving up the screen
   */
  useEffect(() => {
    if (!gameStarted || gameOver) return;
    
    const moveInterval = setInterval(() => {
      setBubbles(prev => {
        const updatedBubbles = prev
          .map(bubble => ({
            ...bubble,
            y: bubble.y - 2, // Move bubbles up
          }))
          .filter(bubble => bubble.y > -60); // Remove bubbles that exit the top
        
        return updatedBubbles;
      });
    }, 16); // ~60 FPS
    
    return () => clearInterval(moveInterval);
  }, [gameStarted, gameOver]);
  
  /**
   * Cleanup on unmount
   * Ensures all timers are cleared when component unmounts
   */
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (bubbleTimerRef.current) clearInterval(bubbleTimerRef.current);
      if (laserTimeoutRef.current) clearTimeout(laserTimeoutRef.current);
      if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current); 

    };
  }, []);
  
  return (
    <View style={styles.container}>
      {/* Game area */}
      <Animated.View
       style={{
          flex: 1,
         transform: [
            shake.interpolate
             ? { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }) }
              : { translateX: 0 },
          ],
        }}
      >
      <Pressable 
        onPress={handleTap} 
        disabled={!gameStarted || gameOver} 
        style={styles.gameArea}
      >
        {/* Bubbles */}
        {bubbles.map(bubble => (
          <Bubble
            key={`bubble-${bubble.id}`}
            x={bubble.x}
            y={bubble.y}
            radius={bubble.radius}
            color={bubble.color}
          />
        ))}
        
        {/**
         * ============== STUDENT TASK 5 ==============
         * TODO: MODIFY LASER RENDERING
         * Currently the laser is a simple vertical line.
         * Enhance it to:
         * 1. Render based on gun position and angle
         * 2. Add visual effects (color, thickness, etc.)
         * 3. Consider adding a cooldown or power meter
         */}
        
        {/* Laser - currently fixed to fire from center of gun */}
        {laserVisible && laserLine && (
          <View
            style={[
              styles.laser,
              {
                position: 'absolute',
                left: laserLine.x,
                top: laserLine.y,
                width: laserLine.length,
                height: 4,
                transform: [
                  { translateX: 0 },            
                  { translateY: -2 },           
                  { rotate: `${laserLine.angle}deg` },
                ],
                transformOrigin: 'left center', 
              },
            ]}
          />
        )}
        {/* Impact flashes */}
        {flashes.map(flash => (
          <View
            key={flash.id}
            style={{
              position: 'absolute',
              left: flash.x - 15,
              top: flash.y - 15,
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: 'yellow',
              opacity: 0.8,
              shadowColor: 'yellow',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 1,
              shadowRadius: 10,
            }}
          />
        ))}
        {/**
         * ============== STUDENT TASK 6 ==============
         * TODO: MODIFY GUN RENDERING
         * Currently the gun is fixed at the bottom center.
         * Update it to:
         * 1. Use the gun position state you created
         * 2. Add visual indication of gun direction/angle
         * 3. Add controls or touch areas for movement
         */}
        
        {/* Gun - currently static in middle */}
        <View
          style={[
            styles.gunBaseContainer,
            {
              left: gunPosition.x - 30,
              top: gunPosition.y - 30,
            },
          ]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderMove={handleTouchMove}
          onResponderGrant={(event) => {
            const { pageX, pageY } = event.nativeEvent;
            console.log('Touch started at:', pageX, pageY);
            setLastTouch({ x: pageX, y: pageY });
          }}
        >
          <View style={styles.gunBase} />
          <View
            style={[
              styles.gunBarrel,
              {
                transform: [{ rotate: `${gunAngle}deg` }],
              },
            ]}
          />
          {isCooldown && (
            <View style={styles.cooldownBarBg}>
              <View
                style={[
                  styles.cooldownBarFg,
                  { width: `${cooldownProgress * 100}%` },
                ]}
              />
            </View>
          )}
        </View>
      </Pressable>
      </Animated.View>
      {/* Score and Timer */}
      <View style={styles.hudContainer}>
        <Text style={styles.scoreText}>Score: {score}</Text>
        <Text style={styles.scoreText}>Time: {timeLeft}s</Text>
      </View>
      {/* Start Screen */}
      {!gameStarted && !gameOver && (
        <View style={styles.overlay}>
          <Text style={styles.title}>Bubble Popper</Text>
          <Pressable onPress={startGame}>
            <View style={styles.button}>
              <Text style={styles.buttonText}>Start Game</Text>
            </View>
          </Pressable>
        </View>
      )}
      {/* Game Over Screen */}
      {gameOver && (
        <View style={styles.overlay}>
          <Text style={styles.title}>Game Over</Text>
          <Text style={styles.scoreText}>Final Score: {score}</Text>
          <Pressable onPress={resetGame}>
            <View style={styles.button}>
              <Text style={styles.buttonText}>Play Again</Text>
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/**
 * ============== STUDENT TASK 7 ==============
 * TODO: ENHANCE THE STYLING
 * Consider adding styles for:
 * 1. Different gun states (active, cooldown)
 * 2. Enhanced laser effects
 * 3. Controls for gun movement
 * 4. Power-ups or special ability indicators
 */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000033',
  },
  gameArea: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  hudContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'absolute',
    top: 30,
    left: 20,
    right: 20,
    zIndex: 10,
  },
  scoreText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  title: {
    color: 'white',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 25,
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  gun: {
    position: 'absolute',
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 50,
    backgroundColor: '#555',
    borderRadius: 5,
  },
  gunBaseContainer: {
    position: 'absolute',
    bottom: 20,
    width: 60,
    height: 60,
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 50,
    backgroundColor: '#555',
  },
  gunBase: {
    width: 40,
    height: 20,
    backgroundColor: '#333',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  gunBarrel: {
    width: 10,
    height: 30,
    backgroundColor: '#222',
    position: 'absolute',
    bottom: 20,
    borderTopColor: '#ff3333',
    borderTopWidth: 4,
    borderRadius: 3,
  },
  gunActive: {
    backgroundColor: '#777', 
    borderColor: '#00ffff',
    borderWidth: 2,
  },
  laser: {
    backgroundColor: '#ff0000',
    shadowColor: '#ff0000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 20,
    zIndex: 90,
  },
  cooldownBarBg: {
    position: 'absolute',
    bottom: 2,
    width: 56,           
    height: 8,           
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#222',
    zIndex: 200,
  },
  cooldownBarFg: {
    height: '100%',
    backgroundColor: '#27d07d',
  },

});
