export default (sequelize, DataTypes) => {
  const ZegoModerationViolation = sequelize.define('ZegoModerationViolation', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    taskId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Moderation task ID from ZEGOCLOUD API'
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'ZEGO room ID'
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id',
      comment: 'ID of the host/streamer'
    },
    riskLevel: {
      type: DataTypes.ENUM('PASS', 'REVIEW', 'REJECT'),
      allowNull: false,
      comment: 'Risk assessment level from ZEGOCLOUD'
    },
    riskType: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Type of risk detected (EROTIC, DIRTY, POLITY, etc.)'
    },
    businessType: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Business recognition category if applicable'
    },
    contentText: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Detected text content from audio transcription'
    },
    audioSegmentUrl: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'URL to the violating audio segment'
    },
    preAudioSegmentUrl: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'URL to the audio segment before violation'
    },
    confidence: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: 'Confidence score of the violation'
    },
    segmentTimestamp: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Timestamp in stream when violation occurred (in seconds)'
    },
    rawData: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Full response data from ZEGOCLOUD callback'
    },
    notificationSent: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether Slack notification has been sent'
    },
    actionTaken: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Action taken by admin (e.g., flagged, suspended)'
    },
    detectedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  }, {
    timestamps: true,
    underscored: true,
    tableName: 'zego_moderation_violations',
    indexes: [
      {
        fields: ['task_id']
      },
      {
        fields: ['meeting_id']
      },
      {
        fields: ['user_id']
      },
      {
        fields: ['risk_level']
      },
      {
        fields: ['notification_sent']
      }
    ]
  })

  return ZegoModerationViolation
}
