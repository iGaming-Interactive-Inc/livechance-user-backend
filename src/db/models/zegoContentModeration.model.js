export default (sequelize, DataTypes) => {
  const ZegoContentModeration = sequelize.define('ZegoContentModeration', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    taskId: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'Moderation task ID from ZEGOCLOUD API'
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'ZEGO room ID where streaming occurs'
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id',
      comment: 'ID of the host/streamer'
    },
    status: {
      type: DataTypes.ENUM('ACTIVE', 'STOPPED', 'COMPLETED'),
      allowNull: false,
      defaultValue: 'ACTIVE',
      comment: 'Current status of moderation task'
    },
    riskTypes: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: ['EROTIC', 'DIRTY', 'POLITY', 'BAN', 'VIOLENT', 'ADVERT', 'MOAN', 'AUDIOPOLITICAL', 'ANTHEN', 'BANDAUDIO'],
      comment: 'Array of risk types being monitored'
    },
    businessTypes: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Array of business recognition categories'
    },
    isMixingEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether stream mixing is enabled for moderation'
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      comment: 'Timestamp when moderation started'
    },
    stoppedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Timestamp when moderation stopped'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Additional notes or metadata'
    }
  }, {
    timestamps: true,
    underscored: true,
    tableName: 'zego_content_moderations',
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
        fields: ['status']
      }
    ]
  })

  return ZegoContentModeration
}
