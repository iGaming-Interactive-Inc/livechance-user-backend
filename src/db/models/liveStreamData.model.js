export default (sequelize, DataTypes) => {
  const LiveStreamMetadata = sequelize.define('LiveStreamMetadata', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id'
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    defaultStreamUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isLiveStreamActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: true
    },
    endTime: {
      type: DataTypes.DATE,
      allowNull: true
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true
    },
    hostName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    password: {
      type: DataTypes.STRING,
      allowNull: true
    },
    costToEnter: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    streamImageUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    ratingId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: {
          tableName: 'ratings',
          schema: 'public'
        },
        key: 'id'
      },
      field: 'rating_id'
    },
    likeCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'like_count'
    },
    zegoModerationTaskId: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'ZEGOCLOUD moderation task ID for this stream'
    },
    activeGameId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
      field: 'active_game_id'
    },
    moreDetails: {
      type: DataTypes.JSONB,
      allowNull: true,
      field: 'more_details'
    },
    activeCasinoGameCode: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: null,
      field: 'active_casino_game_code'
    },
    activeCasinoProvider: {
      type: DataTypes.ENUM('tequity', 'vegas'),
      allowNull: true,
      defaultValue: null,
      field: 'active_casino_provider'
    },
    isScreenSharing: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_screen_sharing'
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'live_stream_metadata',
    schema: 'public',
    timestamps: true,
    updatedAt: false,
    indexes: [
      {
        name: 'live_stream_metadata_pkey',
        unique: true,
        fields: [{ name: 'id' }]
      },
      {
        name: 'index_live_stream_metadata_on_meeting_id',
        fields: [{ name: 'meeting_id' }]
      }
    ]
  })

  LiveStreamMetadata.associate = (models) => {
    LiveStreamMetadata.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    })
    LiveStreamMetadata.hasMany(models.Chat, {
      foreignKey: 'liveStreamId',
      as: 'chats'
    })
    LiveStreamMetadata.belongsTo(models.Rating, {
      foreignKey: 'ratingId',
      as: 'rating'
    })
    // Add association for feedbacks (keep in sync with admin/backend)
    LiveStreamMetadata.hasMany(models.LiveStreamFeedback, {
      foreignKey: 'liveStreamId',
      as: 'feedbacks'
    })
  }

  return LiveStreamMetadata
}
